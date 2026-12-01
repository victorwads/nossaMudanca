# Rotas web

URLs canônicas são em inglês; os nomes das telas continuam traduzidos.

| Área | Rotas |
| --- | --- |
| Fases (entrada da PWA) | `/` |
| Caixas | `/boxes`, `/boxes/labels`, `/boxes/:code/(details|items|photos|audios|label)`, `/boxes/:code/items/:itemId` |
| Apartamento | `/home/floor-plan`, `/home/3d`, `/home/furniture` |
| Transporte | `/transport/3d`, `/transport/configuration`, `/transport/cargo` |
| Mudança | `/move`, `/move/new` |
| Configurações | `/settings/appearance`, `/settings/storage`, `/settings/ai` (abas `?section=search`, `?section=images`, `?section=audio`) |
| Assistente | `/assistant`, `/assistant/:conversationId`, `/assistant/tools` |
| Guia do planejador (público) | `/docs` |
| Login de teste (sem link no menu) | `/login/phone` |

`/boxes/:code`, `/home`, `/transport` e `/settings` abrem a primeira aba. O Hosting e o Vite de desenvolvimento respondem com HTTP 301 para URLs legadas (incluindo `/truck` e suas abas), conforme os aliases de `firebase.json`. Se o service worker servir o shell em vez de consultar a rede, o router aplica os mesmos aliases e substitui a entrada no histórico. Links compartilhados (inclusive o editor de móveis com `?movel=`) permanecem válidos.
