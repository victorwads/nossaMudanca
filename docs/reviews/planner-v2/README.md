# Guia do Novo lar · arquivos v2

**Antes:** no celular, a pessoa precisava passar pelo índice completo antes de descobrir como começar. O pacote ficava no fim de Primeiros passos; o primeiro arquivo de planta vinha depois da tabela técnica.

**Depois:** a primeira tela já oferece Abrir Novo lar. O guia diferencia quem tem arquivo de quem começa sem um. Pacote, planta, modelos e materiais têm destinos próprios no índice. A referência dos campos é opcional; o exemplo de um cômodo explica a conversão de 90 cm para `0.9` no JSON.

**Validação:** no Docker existente (`localhost:5173/docs`), os pares `before`/`after` mostram a primeira tela em 360 e 1440 px, nos temas claro e escuro. As imagens `example` mostram a seção da planta. Sem rolagem horizontal da página em 360, 390, 768, 1024 e 1440 px. No celular, o índice abriu por teclado, o link focou a seção, a referência expandiu e o retorno levou ao índice. A abertura direta de `#plan` preservou o destino. O contraste mínimo dos tokens no exemplo de um cômodo foi de 4,51:1 no tema claro e 5,64:1 no escuro.
