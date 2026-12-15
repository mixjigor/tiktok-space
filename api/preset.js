export const config = { runtime: "edge" };

const wait = ms => new Promise(r => setTimeout(r, ms));
const POLA = /(?:https?:\/\/)?(?:www\.)?(?:alight\.link|alightcreative\.com|alight\.cr|mediafire\.com|drive\.google\.com)\/[^\s"'<>]+/gi;

async function ambil(path) {
  for (let i = 0; i < 2; i++) {
    const json = await (await fetch("https://www.tikwm.com" + path)).json();
    if (json.code === 0) return json.data;
    await wait(1200);
  }
  return null;
}

export default async function handler(req) {
  const link = new URL(req.url).searchParams.get("url") || "";
  try {
    const host = new URL(link).hostname;
    if (host !== "tiktok.com" && !host.endsWith(".tiktok.com")) throw 0;
  } catch { return Response.json({ error: "Link TikTok tidak valid." }, { status: 400 }); }

  const hasil = new Set();
  const cari = teks => (String(teks || "").match(POLA) || []).forEach(u =>
    hasil.add("https://" + u.replace(/^https?:\/\//i, "").replace(/[.,!)]+$/, "")));

  try {
    const url = encodeURIComponent(link);
    const video = await ambil("/api/?url=" + url);
    cari(video?.title);
    let cursor = 0, dicek = 0, gagal = false;
    for (let hal = 0; hal < 4; hal++) {
      await wait(1100);
      const d = await ambil(`/api/comment/list?url=${url}&count=50&cursor=${cursor}`);
      if (!d) { gagal = true; break; }
      (d.comments || []).forEach(c => { dicek++; cari(c.text); });
      if (!d.hasMore) break;
      cursor = d.cursor;
    }
    if (gagal && !dicek && !hasil.size) throw 0;
    return Response.json({ links: [...hasil], dicek });
  } catch {
    return Response.json({ error: "Komentar gagal dibaca. Coba lagi sebentar." }, { status: 502 });
  }
}
