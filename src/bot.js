const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  downloadContentFromMessage,
} = require("@whiskeysockets/baileys");
const qrcode = require("qrcode-terminal");
const pino = require("pino");
const { searchAndDownload } = require("./downloader");
const path = require("path");
const fs = require("fs");

const TEMP_DIR = path.join(process.cwd(), "temp");
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });

// Regex para detectar links do Spotify e YouTube
const SPOTIFY_REGEX = /https?:\/\/(open\.)?spotify\.com\/(track|intl-[a-z]+\/track)\/([A-Za-z0-9]+)/i;
const YOUTUBE_REGEX = /https?:\/\/(www\.)?(youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_\-]+)/i;
const SEARCH_PREFIX = /^(play|música|musica|toca|baixar|search|buscar?)\s+(.+)/i;

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("auth");

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    browser: ["MusicBot", "Chrome", "1.0.0"],
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.clear();
      console.log("\n🎵 Music Bot — Escaneie o QR Code abaixo:\n");
      qrcode.generate(qr, { small: true });
      console.log("\nAguardando leitura...\n");
    }

    if (connection === "open") {
      console.log("\n✅ Bot conectado com sucesso!\n");
      console.log("Comandos disponíveis:");
      console.log("  • Envie um link do YouTube ou Spotify");
      console.log("  • Ou use: play <nome da música>\n");
    }

    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      console.log(`❌ Conexão encerrada (código: ${code})`);
      if (shouldReconnect) {
        console.log("🔄 Reconectando...");
        startBot();
      } else {
        console.log("👋 Sessão encerrada. Delete a pasta auth/ e reinicie.");
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg?.message) return;

    const from = msg.key.remoteJid;
    const body =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      msg.message.imageMessage?.caption ||
      "";

    if (!body.trim()) return;

    const isSpotify = SPOTIFY_REGEX.test(body);
    const isYoutube = YOUTUBE_REGEX.test(body);
    const searchMatch = body.match(SEARCH_PREFIX);

    if (!isSpotify && !isYoutube && !searchMatch) return;

    let query = body.trim();
    let queryType = "url";

    if (searchMatch) {
      query = searchMatch[2].trim();
      queryType = "search";
    } else if (isSpotify) {
      queryType = "spotify";
    } else if (isYoutube) {
      queryType = "youtube";
    }

    // Reação de loading
    await sock.sendMessage(from, {
      react: { text: "🎵", key: msg.key },
    });

    await sock.sendMessage(from, {
      text: queryType === "search"
        ? `🔍 Buscando *"${query}"*...`
        : `⬇️ Baixando música...`,
    }, { quoted: msg });

    try {
      const result = await searchAndDownload(query, queryType, TEMP_DIR);

      await sock.sendMessage(
        from,
        {
          audio: { url: result.filePath },
          mimetype: "audio/mpeg",
          ptt: false,
          fileName: `${result.title}.mp3`,
        },
        { quoted: msg }
      );

      // Manda também o nome da música
      await sock.sendMessage(from, {
        text: `🎵 *${result.title}*\n👤 ${result.artist || "Desconhecido"}\n⏱️ ${result.duration || ""}`,
      }, { quoted: msg });

      await sock.sendMessage(from, {
        react: { text: "✅", key: msg.key },
      });

      // Limpa o arquivo após envio
      fs.unlink(result.filePath, () => {});

    } catch (err) {
      console.error("Erro ao processar:", err.message);

      await sock.sendMessage(from, {
        react: { text: "❌", key: msg.key },
      });

      await sock.sendMessage(from, {
        text: `❌ Não consegui baixar essa música.\n\n*Motivo:* ${err.message}\n\nTente outro link ou busca.`,
      }, { quoted: msg });
    }
  });
}

startBot();
