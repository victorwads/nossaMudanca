# Mídia e atalhos no Assistente

Revisão Astra no catálogo do Design System em `localhost:5173`. A comparação usa a linha técnica original (`before`) e exemplos com dados fictícios dos novos componentes (`after`), não respostas de um modelo em produção.

- Miniatura e transcrição aparecem sem expandir o JSON. Mesmo quando o arquivo não abre, a origem continua acessível.
- Os cartões usam o nome real da entidade como título e o tipo como informação secundária; no celular ficam em coluna única. No catálogo, clicar no material abriu `/home/catalog?material=brushed-steel`. Sem autenticação, a rota mostrou o login esperado.
- Larguras verificadas: 360, 390, 768, 1024 e 1440 px, claro e escuro. Nenhum overflow horizontal nos componentes; altura mínima de 44 px nos links de mídia e 60 px nos cartões de entidade. Capturas de 360 e 1440 px nesta pasta.
