const { exec } = require("child_process");
const path = require("path");
const fs = require("fs");
const https = require("https");

// ─── Caminhos fixos ───────────────────────────────────────────────────────────

const { execSync } = require("child_process");

const YTDLP = "yt-dlp";

function findFfmpeg() {
  try {
    // Tenta achar no PATH via where (Windows) ou which (Linux/Mac)
    const cmd = process.platform === "win32" ? "where ffmpeg" : "which ffmpeg";
    const result = execSync(cmd, { shell: true }).toString().trim().split("\n")[0];
    if (result) return result.trim();
  } catch {}
  throw new Error(
    "ffmpeg não encontrado!\n" +
    "Windows: baixe em https://ffmpeg.org/download.html e adicione ao PATH\n" +
    "Linux: sudo apt install ffmpeg\n" +
    "Mac: brew install ffmpeg"
  );
}

const FFMPEG = findFfmpeg();
console.log("✅ ffmpeg:", FFMPEG);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function sanitize(str) {
  return str.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim().replace(/\s+/g, "_");
}

function runCmd(cmd) {
  return new Promise((resolve, reject) => {
    exec(cmd, { maxBuffer: 1024 * 1024 * 50, shell: true }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(stdout.trim());
    });
  });
}

// ─── Spotify: extrai nome via oEmbed (sem auth) ───────────────────────────────

async function getSpotifyTitle(url) {
  return new Promise((resolve, reject) => {
    const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`;
    https.get(oembedUrl, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => {
        try {
          const json = JSON.parse(data);
          resolve(json.title || "");
        } catch {
          reject(new Error("Não foi possível extrair título do Spotify"));
        }
      });
    }).on("error", reject);
  });
}

// ─── YouTube Search ──────────────────────────────────────────────────────────

async function searchYouTube(query) {
  const result = await runCmd(
    `${YTDLP} "ytsearch1:${query.replace(/"/g, "'")}" --print webpage_url --no-playlist --quiet`
  );
  if (!result) throw new Error("Nenhum resultado encontrado no YouTube");
  return result.trim();
}

// ─── Download de áudio via yt-dlp ───────────────────────────────────────────

async function downloadAudio(url, outputDir) {
  const metaRaw = await runCmd(
    `${YTDLP} "${url}" --print "%(title)s|||%(uploader)s|||%(duration_string)s" --no-playlist --quiet`
  );

  const [title = "Música", artist = "", duration = ""] = metaRaw.split("|||");
  const safeName = sanitize(title) || "audio";
  const uid = Date.now();
  const outputTemplate = path.join(outputDir, `${safeName}_${uid}.%(ext)s`);
  const finalPath = path.join(outputDir, `${safeName}_${uid}.mp3`);

  await runCmd(
    `${YTDLP} "${url}" --extract-audio --audio-format mp3 --audio-quality 0 --no-playlist --quiet --no-warnings --ffmpeg-location "${FFMPEG}" -o "${outputTemplate}"`
  );

  if (!fs.existsSync(finalPath)) {
    throw new Error("Arquivo de áudio não foi gerado");
  }

  return { filePath: finalPath, title: title.trim(), artist: artist.trim(), duration: duration.trim() };
}

// ─── Entry point ─────────────────────────────────────────────────────────────

async function searchAndDownload(query, type, tempDir) {
  let youtubeUrl;

  if (type === "spotify") {
    const spotifyTitle = await getSpotifyTitle(query);
    if (!spotifyTitle) throw new Error("Não consegui identificar a música do Spotify");
    youtubeUrl = await searchYouTube(spotifyTitle);
  } else if (type === "youtube") {
    youtubeUrl = query;
  } else {
    youtubeUrl = await searchYouTube(query);
  }

  return await downloadAudio(youtubeUrl, tempDir);
}

module.exports = { searchAndDownload };
