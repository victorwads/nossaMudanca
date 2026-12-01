import type PlannerDocsTranslation from './base';

const pt: PlannerDocsTranslation = {
  link: 'Guia do Novo lar',
  title: 'Guia do Novo lar',
  subtitle:
    'Veja onde cabem os móveis antes da mudança. Comece com uma planta e leve os modelos 3D junto quando compartilhar o arquivo.',
  eyebrow: 'REFERÊNCIA · JSON V2',
  index: 'Nesta página',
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
  names: {
    plan: 'Novo lar',
    room: 'Sala de estar',
    sofa: 'Sofá',
  },
  plan: {
    title: 'Arquivo da planta',
    intro:
      'A planta descreve as medidas e as posições, mesmo sem modelos 3D. Os dois exemplos são arquivos importáveis. Use metros em todo o JSON: para 90 cm, escreva 0.9 (com ponto), não 90.',
    fields: {
      format:
        'Use nossa-mudanca/plan para uma planta avulsa. Dentro do pacote, inclua apenas o conteúdo.',
      version: 'Use 2. Arquivos v1 continuam legíveis.',
      units: 'Todos os comprimentos são em metros (padrão). Não informe centímetros.',
      name: 'Nome do plano, como “Novo lar”.',
      furniture: 'Omita se o imóvel estiver vazio; o padrão é [].',
      rooms:
        'Inclua pelo menos um cômodo. A lista de móveis pode ficar vazia. Cada lista deve ter IDs únicos.',
    },
  },
  unloading: {
    title: 'Descarga de caixas',
    intro:
      'Use Detalhes da caixa para indicar o destino. Ao abrir o Novo lar, caixas soltas de carga sem posição são colocadas em colunas de até três. Ajustes no 2D ou 3D ficam salvos; Reposicionar caixas automáticas não desfaz ajustes manuais.',
    fields: {
      defaultBoxRoomId:
        'No plano. Sem escolha, usa a maior sala de estar, ou o maior cômodo ativo.',
      destinationRoomId:
        'Na caixa. Use o ID de um cômodo ativo ou limpe o destino para seguir o padrão.',
      placement:
        'Na caixa, fora do arquivo da planta: x/z (centro), y (altura da base) em metros, rotation em graus, roomId, auto e placedAt (ISO UTC).',
    },
  },
  rooms: {
    title: 'Cômodos e paredes',
    intro:
      'As coordenadas são em metros. Na vista de cima, x cresce para a direita e y para baixo.',
    fields: {
      'id / name':
        'Use um slug estável como sala-de-estar ou sofa-1 e um nome visível. Não troque o ID ao renomear.',
      kind: 'Tipo: living (padrão), bedroom, kitchen, bathroom, balcony ou hall.',
      'x / y': 'Canto superior esquerdo em metros, padrão (0, 0).',
      'width / depth': 'Largura e profundidade do cômodo em metros.',
      outline:
        'Para um cômodo não retangular, passe pelo menos três vértices em ordem ao redor do perímetro, nas coordenadas da planta.',
      walls:
        'Extremidades a/b na linha central. Sem walls, usa o perímetro; [] não cria paredes. Defina thickness (padrão 0,12 m), height e kind (full, half ou railing). Em railing, height é a altura da mureta (0 se não houver); railing.height é a altura adicional da grade e postSpacing é opcional.',
      openings:
        'Vãos de door ou window. wallId referencia o id de uma parede deste cômodo. offset é a distância até o início do vão a partir de a, width e height são as dimensões e sill é a altura do peitoril (0 para uma porta ao nível do piso).',
      fixtures:
        'Elementos fixos com id, kind (shaft, barbecue, counter, column ou other), outline, height e elevation opcional. Não são móveis nem entram na carga.',
      'wallHeight / ceilingHeight':
        'Altura padrão de parede: 2,50 m. O teto segue todo o contorno na altura da parede, a menos que ceilingHeight defina outra altura ou null (sem teto).',
    },
  },
  furniture: {
    title: 'Móveis e transporte',
    intro:
      'O sofá do exemplo tem 225 × 90 × 85 cm e segue no veículo de carga. No arquivo, as mesmas medidas são gravadas em metros.',
    fields: {
      'id / name':
        'Use um slug estável como sala-de-estar ou sofa-1 e um nome visível. Não troque o ID ao renomear.',
      kind: 'Tipo, como furniture (padrão), appliance ou bed.',
      roomId: 'Opcional. Quando informado, deve ser o id de um cômodo de rooms.',
      dimensions:
        'Informe width, depth e height em metros. O visualizador ajusta o modelo às medidas do móvel, não o contrário.',
      'x / z / rotationDegrees':
        'Padrão (0, 0), rotação 0°. Centro do móvel na planta (z equivale ao y dos cômodos). Rotação em graus em torno do eixo vertical; elevation é a altura da base acima do piso, em metros.',
      transport:
        'none: não entra no plano de carga; truck: vai no veículo de carga; car: vai no carro. Arquivos antigos ainda aceitam goesInTruck; prefira transport.',
      modelId:
        'ID do modelo retornado por home_list_models para a mudança atual, como sofa ou o modelo padrão cardboard-box. Se o modelo não estiver disponível, o móvel vira um bloco com as mesmas dimensões.',
      'materialId / materialOverrides':
        'materialId aplica um material geral; materialOverrides associa nomes de slots a IDs de materiais. Por slot, a ordem é: substituição, material geral, material padrão do modelo.',
    },
  },
  models: {
    title: 'Modelos 3D',
    intro:
      'O modelo define a forma do objeto, não sua posição. A caixa (cardboard-box) já vem no app. Os membros da mudança podem usar modelos próprios, feitos com peças simples ou com um arquivo 3D no formato GLB.',
    fields: {
      name: 'Nome exibido. Você também pode informar nameEn para inglês e kind para classificar o modelo.',
      defaultDimensions:
        'Dimensões de referência em metros, na ordem largura, profundidade e altura.',
      materialSlots:
        'Cada slot de uma peça ou nome de material do GLB aponta para um materialId do registro. Um slot só aceita cor hexadecimal se o material for tintable.',
      parts:
        'Peças procedurais em forma de caixa, com centro [x, y, z], tamanho e slot. Y aponta para cima, e o visualizador ajusta a geometria às dimensões do móvel. Radius arredonda as quinas. Informe parts ou file.',
      file: 'Caminho do arquivo GLB relativo à pasta moves/{moveId}/models/ da mudança no Storage. Informe file ou parts. O caminho do exemplo é ilustrativo.',
    },
  },
  materials: {
    title: 'Materiais',
    intro:
      'O material define o acabamento, como tecido no assento ou madeira nos pés do sofá. Escolha um material do catálogo do app e use seu ID no modelo. O exemplo mostra um item do catálogo; não é um arquivo para importar.',
    fields: {
      'id / type / category':
        'ID estável, tipo (textured ou tintable) e categoria, como wood, fabric, glass ou metal. Consulte os materiais com home_list_materials ou home_get_material.',
      'color / roughness / metalness':
        'Cor base, rugosidade (0 = liso) e aparência metálica (1 = metal). Rugosidade e metalness vão de 0 a 1.',
      'transmission / indexOfRefraction':
        'Transmissão de luz e índice de refração; o vidro, por exemplo, tem transmissão alta.',
      maps: 'Texturas opcionais de cor (color), relevo aparente (normal) e rugosidade (roughness), servidas em /materials/.',
    },
  },
  tools: {
    title: 'Ferramentas do Assistente',
    intro:
      'O MCP e o WebMCP usam o mesmo catálogo para consultar e organizar a mudança. As ferramentas ficam agrupadas por domínio; no chat, a IA liga só os domínios de que precisa em cada conversa.',
    fields: {
      'Criar ou editar':
        'Nomes com upsert atualizam o registro quando recebem id e criam um novo quando o id é omitido.',
      'Revisar caixa por caixa':
        'boxes_list_pending_review traz uma caixa pronta por vez, com itens, fotos descritas, texto lido e transcrições. Depois, boxes_mark_reviewed grava os itens revisados com as quantidades finais e marca a caixa como revisada. Preserve os IDs existentes e chame de novo se houver outra caixa.',
      'Fotos e áudios':
        'boxes_list_media e boxes_get_media consultam as mídias; boxes_set_media_text grava a descrição da foto, o texto lido ou a transcrição do áudio.',
      Remoções:
        'Remover item ou móvel é uma remoção lógica: o histórico é preservado e a mudança em si nunca é apagada.',
    },
  },
  toolsLink: 'Consulte o catálogo',
  transfer: {
    title: 'Primeiros passos',
    intro:
      'Escolha a mudança que você quer planejar. No Novo lar, cada planta mostra os cômodos e os objetos daquela mudança.',
    fields: {
      'Já tenho um arquivo':
        'Abra Novo lar → Importar e selecione o pacote. Confira a prévia antes de confirmar. Se já houver uma planta, o app baixa uma cópia de segurança antes de substituí-la.',
      'Quero começar sem arquivo':
        'Peça ao Assistente: “Crie uma sala de 4 × 3 m”. Depois, abra a Planta 2D para posicionar os móveis ou use a aba Objetos para ajustar suas medidas.',
      'Prefiro editar o arquivo':
        'Copie a planta de um cômodo na seção Arquivo da planta. Ajuste as medidas, salve como texto com a extensão .json e importe em Novo lar.',
    },
  },
  bundle: {
    title: 'Pacote único',
    intro:
      'Use Exportar pacote para guardar a planta e os modelos da mudança em um só arquivo. Para abri-lo de novo, escolha Importar → Selecionar pacote.',
    fields: {
      'O que vem no pacote':
        'O campo plan reúne cômodos e objetos. O campo models guarda os modelos 3D usados na mudança e pode ficar vazio ([]). Para um modelo GLB, o arquivo exportado inclui a geometria em glbBase64.',
      'E se os arquivos vierem separados?':
        'Em Importar, escolha os arquivos JSON ou a pasta. Você pode trazer só modelos, sem trocar a planta. Se um modelo já existir, escolha qual versão manter; objetos sem modelo aparecem como blocos.',
    },
  },
  fieldReference: 'Consultar campos',
  backToIndex: 'Voltar ao índice',
  packageExample: 'Pacote importável · sala com sofá',
  minimalPlan: 'Planta de um cômodo · sala.json',
  completePlan: 'Planta com paredes e sofá · novo-lar.json',
  roomExample: 'Um objeto em rooms',
  furnitureExample: 'Um objeto em furniture',
  procedural: 'Modelo procedural',
  glb: 'Modelo GLB',
  materialExample: 'Material texturizado do registro',
  openApartment: 'Abrir Novo lar',
};

export default pt;
