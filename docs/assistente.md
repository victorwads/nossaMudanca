# Assistente Beta

O chat usa Gemini 3.8 Flash no [Firebase AI Logic](https://firebase.google.com/docs/ai-logic/models), com Google AI (Gemini Developer API). A pergunta e os resultados das ferramentas necessários para respondê-la são enviados ao modelo. A conversa fica no IndexedDB, por usuário e mudança. Em **Nova conversa**, o app apaga o histórico local daquela mudança.

Em Automático, o chat tenta o Gemini Nano e recorre somente ao Google AI quando o Nano não está disponível ou não consegue atender. Pode escolher Google AI diretamente ou Gemini Nano para nunca usar um modelo na nuvem. O uso novo do Google AI é registrado como `google-ai-studio`; o consumo anterior permanece separado no histórico.

As etapas MCP exibem nome da função, estado, duração e detalhes recolhíveis. Chamadas que alteram dados aguardam confirmação antes de executar.

## Gemini Nano no aparelho

A opção Gemini Nano sempre aparece no chat e em Configurações → IA → Revisões. Selecioná-la explicitamente não permite fallback de inferência para a nuvem. Em Configurações → IA → Geral confira o download de texto, imagem e áudio.

Para ferramentas no chat, ative `chrome://flags/#prompt-api-tool-use` e reinicie o Chrome. A [demonstração oficial](https://chrome.dev/web-ai-demos/prompt-api-tool-use/) usa essa flag; o [explainer](https://github.com/webmachinelearning/prompt-api#tool-use) explica que o Chrome devolve pedidos de chamada e o app decide executá-los. Alterações continuam exigindo confirmação. O [Firebase AI Logic híbrido Web](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started#features_not_yet_supported_for_on-device_inference) não oferece function calling local.

Em Revisões, o Nano pode propor o plano com tool nativa ou usar saída JSON estruturada no mesmo aparelho. O app valida o plano antes de gravar; se ele não couber mesmo após dividir as evidências, nada é aplicado.

## Contexto e consumo

O Assistente mantém a instrução de sistema estável e monta a lista de ferramentas por conversa. A chamada `tools_enable_domains` lista nomes e descrições curtas; `tools_describe` habilita os esquemas necessários. Ordens de ativação são reconstruídas do transcript privado. Buscas reconhecíveis de caixa já incluem `boxes_search` e apresentação, sem rodada extra. A fila automática revisa evidência de uma caixa e não carrega o catálogo do chat.

Em perguntas de localização, o Assistente só consulta `boxes_search` (até duas formulações), sem abrir caixas ou listar áudios. Mostra os candidatos e as mídias encontradas dentro da resposta. O fluxo geral executa até seis rodadas de ferramentas; ao atingir o teto ou interromper uma rodada, tenta concluir com as evidências já obtidas e sem novas ferramentas.

O histórico completo de texto e de ferramentas é reenviado no Google AI e na OpenAI, até o limite de consumo de 128 mil tokens da conversa. Só o Nano usa uma janela de turnos recentes, com orientação para refazer uma leitura quando a evidência estiver fora dela. As fotos pedidas por ferramentas são normalizadas para JPEG com lado maior de até 768 px; os originais não mudam. O chat não limita a quantidade de fotos por pergunta.

O [cache implícito do Google](https://ai.google.dev/gemini-api/docs/caching) para Gemini 3.8 Flash tem piso documentado de 4.096 tokens e não garante acerto. O app não aumenta o prompt para atingir esse piso. Alterar esquemas ou deslocar a janela pode reduzir hits. O SDK informa `cachedContentTokenCount`: o app guarda esse subconjunto dos tokens de entrada, com desconto conforme tabela do provedor, não como tokens gratuitos. O [cache explícito do Firebase AI Logic](https://firebase.google.com/docs/ai-logic/context-caching) requer templates e gerenciamento externo; não está habilitado neste chat dinâmico.

O contador por conversa usa o total de tokens de entrada e saída das rodadas registradas desde a implantação. Tokens em cache integram a entrada, sem contagem dupla. A 90% de 128 mil tokens surge um aviso, e atingir o limite impede novas perguntas na conversa sem apagar o histórico. Contagens estimadas do Nano também entram.

Ao navegar para outra tela com a mesma conta e mudança, a pergunta em andamento continua no navegador e salva a resposta na conversa. A bolinha de nova resposta no menu abre a conversa pendente e desaparece ao lê-la. Volte à conversa para cancelar ou confirmar ações; sair da conta ou trocar de mudança encerra o trabalho local. Fechar ou recarregar o app não mantém a inferência em execução.

## OpenAI com sua chave

Em **Configurações → IA → Geral**, salve ou remova a sua chave da OpenAI. Use uma chave restrita de um projeto próprio: qualquer script da origem, extensão maliciosa ou pessoa com acesso ao navegador pode tentar extraí-la. Apagar a chave aqui não a revoga na OpenAI. O valor não é copiado para o Firestore nem para os logs do app. O navegador envia solicitações diretamente à [Responses API](https://platform.openai.com/docs/api-reference/responses), sem proxy do Nossa Mudança, com `store: false`.

O modelo é [GPT-6 Luna](https://platform.openai.com/docs/models/gpt-6-luna), sem seletor. [Flex](https://platform.openai.com/docs/guides/flex-processing) é padrão; o app repete uma vez no mesmo modo em timeout/429 temporário. Uma tentativa que expirou no cliente ainda pode ser faturada se a OpenAI a processar. A tarifa Padrão só é usada por escolha explícita. O [cache de prompt](https://platform.openai.com/docs/guides/prompt-caching) usa breakpoint explícito no prefixo e janela mínima solicitada de 12 horas, que pode ter custo de gravação. O app separa os tokens lidos do cache em Consumo.

Automático tenta Nano → OpenAI (se houver chave neste navegador) → Google AI. A escolha explícita de OpenAI não troca de provedor. Revisões usam a mesma integração e continuam exigindo permissão para enviar texto; os fluxos de fotos e áudio não usam a chave da OpenAI.

## App Check e ambiente local

- O app web do projeto Nossa Mudança já está registrado no App Check com reCAPTCHA Enterprise. Para outro projeto: registre o app e seus domínios, configure `VITE_FIREBASE_APP_CHECK_SITE_KEY` com a site key pública e ative a exigência no Firebase AI Logic conforme a [documentação](https://firebase.google.com/docs/ai-logic/app-check). Não é necessário ativar enforcement no Firestore/Storage para usar o chat.
- No Docker/Vite, Auth, Firestore e Storage são emulados, mas a geração usa o projeto Firebase **real**. Registre um token de depuração em App Check → app web → Gerenciar tokens de depuração; coloque `VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN` em `hosting/.env.local` e reinicie o serviço `web`. Nunca publique esse token; ele só é usado em DEV.
- Se a API retornar `429 RESOURCE_EXHAUSTED` com `Your prepayment credits are depleted`, verifique os créditos do projeto no [Google AI Studio](https://ai.studio/projects). O app não troca de provedor sem um backend disponível.

## Smoke test

Em uma mudança de teste com um item “Cabo HDMI”, ligue **Serviços de IA** em Configurações, abra **Assistente** e pergunte “Quais caixas têm cabo HDMI?”. Confira a chamada `boxes_search` e o código da caixa na resposta. Para testar o modo vetorial, ative a busca inteligente no aparelho, aceite o download do modelo e aguarde a indexação. Sem índice ou sem modelo disponível, a ferramenta usa texto e informa o motivo. Recarregue a página para verificar o histórico. Para testar ações de escrita, peça a criação de uma caixa e confira que recusar não grava nada, enquanto confirmar grava.
