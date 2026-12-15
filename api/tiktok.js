export const config = { runtime: "edge" };

const fail = (error, status) => Response.json({ error }, { status });
const wait = ms => new Promise(r => setTimeout(r, ms));

async function lookup(link) {
  const api = "https://www.tikwm.com/api/?hd=1&url=" + encodeURIComponent(link);
  for (let i = 0; i < 2; i++) {
    const json = await (await fetch(api)).json();
    if (json.code === 0) return json.data;
    await wait(1200); // batas sekitar 1 permintaan per detik
  }
  return null;
}

export default async function handler(req) {
  const q = new URL(req.url).searchParams;
  const link = q.get("url") || "";
  try {
    const host = new URL(link).hostname;
    if (host !== "tiktok.com" && !host.endsWith(".tiktok.com")) throw 0;
  } catch { return fail("Link TikTok tidak valid.", 400); }

  try {
    const d = await lookup(link);
    if (!d) return fail("Video tidak ditemukan atau layanan sedang sibuk. Coba lagi.", 502);
    const images = d.images || [];
    const type = q.get("type");

    if (!type) {
      return Response.json({
        title: d.title || "",
        author: d.author?.unique_id || "",
        cover: d.cover ? new URL(d.cover, "https://www.tikwm.com").href : "",
        images: images.length,
        hd: Boolean(d.hdplay),
        music: Boolean(d.music)
      });
    }

    const src = type === "hd" ? d.hdplay
      : type === "mp4" ? d.play
      : type === "mp3" ? d.music
      : type === "img" ? images[Number(q.get("i"))] : null;
    if (!src) return fail("File tidak tersedia.", 404);

    const file = await fetch(new URL(src, "https://www.tikwm.com"));
    if (!file.ok) return fail("Gagal mengambil file.", 502);
    const ext = type === "mp3" ? "mp3" : type === "img" ? "jpg" : "mp4";
    return new Response(file.body, {
      headers: {
        "Content-Type": file.headers.get("Content-Type") || "application/octet-stream",
        "Content-Disposition": `attachment; filename="tiktokspace-${d.id}${type === "img" ? "-" + q.get("i") : ""}.${ext}"`
      }
    });
  } catch { return fail("Terjadi kesalahan. Coba lagi.", 500); }
}
