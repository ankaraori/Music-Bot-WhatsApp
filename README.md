# 🎵 Music Bot — WhatsApp

Bot simples para WhatsApp que baixa músicas do YouTube e Spotify e envia como áudio direto no chat.

---

## Requisitos

- **Node.js** 18+
- **Python** + **yt-dlp** instalado
- **ffmpeg** instalado

### Instalar dependências do sistema

```bash
# yt-dlp
pip install yt-dlp

# ffmpeg (Ubuntu/Debian)
sudo apt install ffmpeg

# ffmpeg (macOS)
brew install ffmpeg
```

---

## Instalação

```bash
# Clone ou extraia o projeto
cd music-bot

# Instale as dependências Node
npm install

# Inicie o bot
npm start
```

---

## Uso

1. Rode `npm start`
2. Escaneie o QR Code com o WhatsApp
3. Pronto! O bot já está online

### Comandos

| Tipo | Exemplo |
|------|---------|
| Link do YouTube | `https://youtube.com/watch?v=...` |
| Link do Spotify | `https://open.spotify.com/track/...` |
| Busca com prefixo | `play construção chico buarque` |
| Busca com prefixo | `música bohemian rhapsody queen` |
| Busca com prefixo | `toca never gonna give you up` |

**Prefixos aceitos:** `play`, `música`, `musica`, `toca`, `baixar`, `search`, `buscar`

---

## Como funciona

```
Mensagem do usuário
       │
       ▼
┌──────────────────┐
│  Detecta tipo    │
│  (YT / Spotify / │
│   busca textual) │
└──────┬───────────┘
       │
       ▼ Spotify?
┌──────────────────┐
│ Extrai título    │
│ via oEmbed API   │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ Busca no YouTube │
│ (yt-dlp search)  │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ Baixa MP3        │
│ via yt-dlp+ffmpeg│
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ Envia áudio no   │
│ WhatsApp         │
└──────────────────┘
```

---

## Estrutura

```
music-bot/
├── index.js          # Entry point
├── src/
│   ├── bot.js        # Lógica do WhatsApp (Baileys)
│   └── downloader.js # Download via yt-dlp
├── auth/             # Sessão do WhatsApp (criada automaticamente)
├── temp/             # Áudios temporários (criada automaticamente)
└── package.json
```

---

## Notas

- O bot responde **apenas** a mensagens com link de YT/Spotify ou prefixo de busca — não interfere em conversas normais.
- Áudios temporários são deletados automaticamente após o envio.
- Para resetar a sessão, delete a pasta `auth/` e reinicie.
- Links do Spotify funcionam sem chave de API — o bot usa o endpoint público oEmbed para extrair o título e depois busca no YouTube.
