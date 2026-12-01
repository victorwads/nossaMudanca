# Fila de transcrição de áudio

Com Serviços de IA ligados, o app procura áudios de caixas vivas na réplica da mudança ativa, em qualquer tela enquanto houver uma aba visível. O [guia do Chrome](https://developer.chrome.com/docs/ai/prompt-api#multimodal_capabilities) aceita `AudioBuffer` na Prompt API. O [adaptador híbrido do Firebase](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started#limitations) não oferece áudio no aparelho, por isso a transcrição chama a API nativa. A disponibilidade e o download verificam a modalidade `audio`.

O navegador decodifica WebM/Opus e outros formatos que suporta para PCM a 16 kHz. O app converte para mono e usa trechos de até 20 s, cada um em uma sessão nova, para limitar o contexto. Os trechos são unidos na ordem original. O áudio e a transcrição mantêm o idioma original; o Prompt API não anuncia `pt` como opção de idioma da sessão. Qualidade em pt-BR depende do modelo do Chrome.

**Permitir transcrição de áudios na nuvem** começa desligado. Com consentimento independente das fotos, somente os trechos que falham localmente são enviados como WAV a Gemini 3.8 Flash (Firebase AI Logic / Google AI com App Check). Selecionar o provedor Gemini Nano impede qualquer fallback.

Pausa, cancelamento, falhas e backoff usam a mesma política da [fila de fotos](photo-queue.md), com estado separado. O Firestore recebe a transcrição completa, `transcribedBy: ai`, `transcribedAt` e `model` só se o áudio continuar pendente e ativo. Texto vazio com autoria de IA identifica uma gravação sem fala inteligível. A indexação existente atualiza os embeddings na próxima varredura; não há novo serviço de embeddings.
