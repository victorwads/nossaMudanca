# Transcrição local (Whisper)

- Endpoint: http://127.0.0.1:8001/inference (whisper.cpp via whisper-proxy, modelo ggml-large-v3-turbo-q5_0)
- Health: http://127.0.0.1:8001/health
- Timeout: 30000 ms
- Sem autenticação; só funciona nesta máquina (loopback).

Uso (áudio baixado pela URL temporária de boxes_get_media com type: audio):

```sh
curl -s -o /tmp/audio.webm "$URL"
curl -s -m 120 http://127.0.0.1:8001/inference -F file=@/tmp/audio.webm -F language=pt -F response_format=json
```
Resposta: JSON com campo `text`.
