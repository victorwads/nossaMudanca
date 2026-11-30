import type PlannerDocsTranslation from './base';

const pt: PlannerDocsTranslation = {
  link: 'Guia do planejador',
  title: 'Guia do planejador',
  subtitle:
    'Da planta ao transporte: entenda os arquivos JSON que descrevem a planta do novo lar, os móveis e a aparência em 3D.',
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
      'O arquivo da planta reúne os cômodos e os móveis. O exemplo completo abaixo pode ser importado no app; os demais blocos são trechos ou documentos de catálogo.',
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
      'width / depth': 'Posição do canto superior esquerdo, largura e profundidade do retângulo.',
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
    title: 'Modelos padrão e da mudança',
    intro:
      'Caixa (cardboard-box) é o único modelo padrão. Os modelos personalizados são compartilhados entre os membros da mudança e ficam em moves/{moveId}/models/{slug}. O slug é gerado a partir do nome na criação do modelo.',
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
    title: 'Registro versionado de materiais',
    intro:
      'Os materiais ficam registrados no pacote @nossa-mudanca/materials, não no Firestore. PBR significa renderização baseada em física: a superfície reage à luz de acordo com suas propriedades.',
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
  transfer: {
    title: 'Primeiros passos do Novo lar',
    intro: 'Escolha como começar: importar, pedir ao assistente ou montar a planta manualmente.',
    fields: {
      '01 · Importar um pacote ou pasta':
        'Abra Novo lar → Importar. Selecione o pacote único, vários arquivos JSON ou uma pasta. Confira os cômodos, objetos e modelos na prévia. Para substituir uma planta, confirme o download do backup antes da troca.',
      '02 · Criar do zero com o assistente':
        'Abra o Assistente e peça: “Crie a planta com uma sala de 4 × 5 m e uma cozinha de 3 × 3 m ao lado”. Ele usa as ferramentas home_*, como home_add_room e home_add_furniture, na mudança ativa. Ajuste as medidas e a posição dos cômodos no pedido.',
      '03 · Desenhar e editar manualmente':
        'Para traçar os cômodos, preencha rooms no exemplo abaixo com medidas em metros e importe o arquivo. Na Planta 2D, arraste e gire móveis; na aba Móveis, adicione objetos e edite suas medidas e seu destino.',
      'Formato do pacote':
        'Um JSON com format: nossa-mudanca/home, version: 2, units: "meters", plan (cômodos, paredes, vãos, elementos fixos e objetos da planta) e models (modelos desta mudança; pode ser []). Exportar pacote baixa esse arquivo. Para modelos GLB, a exportação inclui o arquivo em glbBase64.',
      'Arquivos separados e dependências':
        'O app também aceita JSONs de planta e de modelo. Os materiais são definidos em código; os modelos referenciam seus IDs. Na confirmação, o app importa os modelos antes da planta e dos objetos. Se faltar um modelo, o objeto aparece como bloco. Se um modelo já existir, você escolhe se quer mantê-lo ou usar o importado.',
    },
  },
  packageExample: 'Pacote completo · novo-lar.nossa-mudanca.json',
  minimalPlan: 'Plano mínimo · um cômodo',
  completePlan: 'Plano completo · novo-lar.json',
  roomExample: 'Um objeto em rooms',
  furnitureExample: 'Um objeto em furniture',
  procedural: 'Modelo procedural',
  glb: 'Modelo GLB',
  materialExample: 'Material texturizado do registro',
  openApartment: 'Abrir Novo lar',
};

export default pt;
