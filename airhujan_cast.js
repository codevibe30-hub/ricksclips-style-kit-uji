// Cast baru video "Ibu yang Menjual Air Hujan" — outfit/hat tambahan pola terkunci kit.
// Peci hitam untuk Pak RT, kerudung untuk Ibu Wati.
HATS.peci = (g, cx, cy, o) => {
  const c = o.hatCol ?? "#23202a";
  const top = [[cx - 78, cy - 46], [cx - 84, cy - 138], ...qc([cx - 84, cy - 138], [cx, cy - 152], [cx + 84, cy - 138]), [cx + 78, cy - 46], ...qc([cx + 78, cy - 46], [cx, cy - 62], [cx - 78, cy - 46])];
  softShade(g, top, cx, cy - 95, 90, c, mulc(c, 0.72)); P(g, top); fillLine(g, null);
  line(g, qc([cx - 60, cy - 128], [cx, cy - 140], [cx + 60, cy - 128]), 4, mulc(c, 1.7));
};
HATS.kerudung = (g, cx, cy, o) => {
  const c = o.hatCol ?? "#2e8f86";
  const pts = [...qc([cx - 104, cy + 66], [cx - 122, cy - 96], [cx - 30, cy - 128]), ...qc([cx - 30, cy - 128], [cx + 70, cy - 140], [cx + 104, cy - 40]), ...qc([cx + 104, cy - 40], [cx + 112, cy + 40], [cx + 96, cy + 84]), ...qc([cx + 96, cy + 84], [cx, cy + 58], [cx - 96, cy + 84]), ...qc([cx - 96, cy + 84], [cx - 112, cy + 40], [cx - 104, cy + 66])];
  const inner = sup(cx, cy - 2, 84, 82, 2.05, 2.2, 64);
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  inner.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  const gr = g.createRadialGradient(cx - 40, cy - 80, 20, cx, cy - 40, 150);
  gr.addColorStop(0, mulc(c, 1.08)); gr.addColorStop(1, mulc(c, 0.74));
  g.fillStyle = gr; g.fill("evenodd");
  P(g, pts); fillLine(g, null);
  inkRing(g, inner, 8, 0.3, Math.PI * 0.5, FC);
  ell(g, cx + 62, cy - 108, 10, 10, "#f2c14e", 3);
};

export const CAST = {
  wati: { outfit: "dress", top: "#2e8f86", hat: "kerudung", hatCol: "#35a79b" },
  pakrt: { outfit: "suit", top: "#4a5d3a", shirt: "#f6f3ee", hat: "peci", moustache: "#3a2a22" },
  ibu1: { outfit: "dress", top: "#c0392b", hairStyle: "bun", hair: "#2b211c" },
  ibu2: { outfit: "dress", top: "#7d4f9e", hairStyle: "long", hair: "#241a16" },
  bapak1: { outfit: "tee", top: "#e07b2a", pants: "#3b3f52", hat: "cap", hatCol: "#2e6fb8" },
  anak: { kid: true, outfit: "school", top: "#ffffff", pants: "#b52a32", hairStyle: "hair", hair: "#1e1714" },
  pedagang: { outfit: "apron", top: "#3f8f6f", pants: "#5a4632", hat: "straw" },
};
