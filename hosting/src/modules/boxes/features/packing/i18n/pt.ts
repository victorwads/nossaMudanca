import type PackingTranslation from './base';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const pt: PackingTranslation = {
  list: {
    title: 'Encaixotar',
    subtitle: (count) => (count === 0 ? 'Nenhuma caixa ainda' : plural(count, 'caixa', 'caixas')),
    newBox: '+ Nova caixa',
    creating: 'Criando…',
    search: 'Buscar',
    searchPlaceholder: 'Código, categoria ou item',
    loading: 'Carregando caixas…',
    emptyTitle: 'Nenhuma caixa ainda',
    emptyDescription: 'Crie a primeira caixa com um toque. O código é gerado automaticamente.',
    noResults: 'Nenhuma caixa encontrada para esta busca.',
    itemsSummary: (units, kinds) =>
      units === 0
        ? 'Vazia'
        : `${plural(units, 'unidade', 'unidades')} · ${plural(kinds, 'item', 'itens')}`,
    noCategory: 'Sem categoria',
    rowSubtitle: (category, summary) => `${category} · ${summary}`,
    labelsTitle: 'Etiquetas',
    loadError: 'Não foi possível carregar as caixas.',
    createError: 'Não foi possível criar a caixa.',
  },
  detail: {
    back: 'Caixas',
    loading: 'Carregando caixa…',
    notFound: 'Caixa não encontrada.',
    category: 'Categoria',
    categoryPlaceholder: 'Ex.: Cozinha, Livros, Eletrônicos',
    dimensionsTitle: 'Medidas em cm (opcional)',
    width: 'Largura',
    height: 'Altura',
    depth: 'Profundidade',
    saveDimensions: 'Salvar medidas',
    clearDimensions: 'Limpar',
    dimensionsSaved: (summary) => `Medidas: ${summary}`,
    dimensionsSummary: (width, height, depth) => `${width} × ${height} × ${depth} cm`,
    dimensionsIncomplete: 'Preencha largura, altura e profundidade, ou deixe todas vazias.',
    dimensionsInvalid: 'Use números maiores que zero.',
    itemsTitle: (units) =>
      units === 0 ? 'Itens' : `Itens (${plural(units, 'unidade', 'unidades')})`,
    itemName: 'Item',
    itemNamePlaceholder: 'Ex.: cabo HDMI',
    quantity: 'Qtd.',
    addItem: 'Adicionar',
    itemNameRequired: 'Informe o nome do item.',
    quantityInvalid: 'Quantidade deve ser um número inteiro maior que zero.',
    noItems: 'Nenhum item nesta caixa ainda.',
    decrease: (name) => `Diminuir ${name}`,
    increase: (name) => `Aumentar ${name}`,
    removeItem: (name) => `Remover ${name}`,
    labelTitle: 'Etiqueta',
    deleteBox: 'Excluir caixa',
    confirmDelete: (code) => `Excluir a caixa ${code} e todos os itens?`,
    saveError: 'Não foi possível salvar. Tente novamente.',
    openItem: (name) => `Detalhes e fotos de ${name}`,
    itemPhotos: (count) => `📷 ${count}`,
    itemDescription: 'Descrição do item (opcional)',
    itemDescriptionPlaceholder: 'Ex.: cor, marca, estado',
    close: 'Fechar',
  },
};

export default pt;
