# Revisão do diálogo de importação do Novo lar

Quem importa quer saber o que vai entrar na mudança **antes** de alterar a planta. O diálogo anterior oferecia arquivos e pasta sem explicar o que compõe um pacote. Na prévia, “Modelos / Manter o atual” não deixava claro quantos modelos seriam afetados.

- O caminho principal aceita o pacote exportado. “Arquivos separados” reúne as alternativas de selecionar vários JSONs ou uma pasta inteira.
- A prévia destaca a planta de entrada e suas três contagens; se só houver modelos, informa que a planta não muda. A escolha de versão vale para os modelos repetidos, com lista recolhida e versões atuais mantidas por padrão.
- A confirmação de troca de planta identifica qual será substituída e em que ordem ocorrem o download do backup e a substituição. Trocar os arquivos é uma ação secundária.

## Evidências no Docker local

| Área e largura da tela | Claro | Escuro |
| --- | --- | --- |
| Escolha da origem · 360 px | [Antes](antes-escolha-360-light.png) / [Depois](depois-escolha-360-light.png) | [Antes](antes-escolha-360-dark.png) / [Depois](depois-escolha-360-dark.png) |
| Escolha da origem · 1440 px | [Antes](antes-escolha-1440-light.png) / [Depois](depois-escolha-1440-light.png) | [Antes](antes-escolha-1440-dark.png) / [Depois](depois-escolha-1440-dark.png) |
| Prévia · 360 px | [Antes](antes-previa-360-light.png) / [Depois](depois-previa-360-light.png) | [Antes](antes-previa-360-dark.png) / [Depois](depois-previa-360-dark.png) |
| Prévia · 1440 px | [Antes](antes-previa-1440-light.png) / [Depois](depois-previa-1440-light.png) | [Antes](antes-previa-1440-dark.png) / [Depois](depois-previa-1440-dark.png) |

Capturas restritas ao diálogo. Escolha e prévia sem rolagem horizontal nas larguras 360, 390, 768, 1024 e 1440 px nos dois temas. Tab chega ao seletor de arquivos com foco visível; Esc fecha a folha.

Na mudança de QA, o pacote único e a pasta apresentaram **9 cômodos, 79 objetos e 72 modelos**, com 72 modelos já existentes. A pasta também continha uma lista de conferência ignorada. Selecionar apenas dois modelos resultou em 0/0/2 e permitiu trocar a política de conflitos sem alterar a planta. O botão Exportar pacote baixou um arquivo; um JSON malformado exibiu erro sem salvar. A revisão testou a prévia sem confirmar substituição de dados.
