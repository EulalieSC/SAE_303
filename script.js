const canvas = document.getElementById("disques");
const ctx = canvas.getContext("2d");
const bulle = document.getElementById("bulle");
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
const boutonPause = document.getElementById("pause");
const annonce = document.getElementById("annonce");
let fige = calme;
let especes = [], disques = [], L = 0, H = 0, survol = null, image = 0, images = 0;

async function charger() {
    if (!CSV_URL) return preparer(lireCSV(CSV_SECOURS));
    try {
        const rep = await fetch(CSV_URL, { cache: "no-store" });
        if (!rep.ok) throw new Error(rep.status);
        const lues = preparer(lireCSV(await rep.text()));
        if (!lues.length) throw new Error("CSV vide ou colonnes non reconnues");
        return lues;
    } catch (e) {
        console.warn("Lecture du CSV impossible, copie de secours utilisée.", e);
        return preparer(lireCSV(CSV_SECOURS));
    }
}

/* Couleur : statuts menacés (CR, EN, VU) en rouge, les autres en vert olive */
const couleur = uicn => MENACE.includes(uicn) ? "#EA3A0B" : "#4B502C";

function creer() {
  cancelAnimationFrame(image);
  const dpr = window.devicePixelRatio || 1;
  L = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = L * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  survol = null; bulle.hidden = true;

  const somme = especes.reduce((s, e) => s + Math.PI * e.log * e.log / 4, 0);
  const k = Math.sqrt(0.62 * L * H / somme);

  const melange = [...especes].sort(() => Math.random() - 0.5);
  let x = 0, y = 0, rangee = 0;
  disques = melange.map(e => {
    const r = k * e.log / 2;
    if (x + 2 * r > L) { x = 0; y -= rangee + 4; rangee = 0; }
    const d = { e, r, x: x + r, y: y - r, contour: contour(r) };
    d.px = d.x; d.py = d.y - 1;
    x += 2 * r + 4; rangee = Math.max(rangee, 2 * r);
    return d;
  });

  images = 0;
  if (fige) terminer();
  else { boutonPause.hidden = false; boucle(); }
}

function contour(r) {
  const n = Math.max(18, Math.round(r * 1.1));
  return Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2, rr = r + (Math.random() - 0.5) * Math.min(2.2, r * 0.12);
    return [Math.cos(a) * rr, Math.sin(a) * rr];
  });
}

function simuler() {
  const pas = 4;
  for (let s = 0; s < pas; s++) {
    for (const d of disques) {
      let vx = (d.x - d.px) * 0.985, vy = (d.y - d.py) * 0.985;
      const v = Math.hypot(vx, vy), max = d.r * 0.5;
      if (v > max) { vx *= max / v; vy *= max / v; }
      d.px = d.x; d.py = d.y;
      d.x += vx; d.y += vy + 0.45 / pas;
    }
    for (let i = 0; i < disques.length; i++) {
      const a = disques[i];
      for (let j = i + 1; j < disques.length; j++) {
        const b = disques[j];
        const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const dist = Math.sqrt(d2), corr = (min - dist) / dist * 0.8;
        const ma = a.r * a.r, mb = b.r * b.r, pa = mb / (ma + mb), pb = 1 - pa;
        a.x -= dx * corr * pa; a.y -= dy * corr * pa;
        b.x += dx * corr * pb; b.y += dy * corr * pb;
      }
    }
    for (const d of disques) {
      if (d.x < d.r) d.x = d.r;
      if (d.x > L - d.r) d.x = L - d.r;
      if (d.y > H - d.r) { d.y = H - d.r; d.px += (d.x - d.px) * 0.15; }
    }
  }
}

function dessiner() {
  ctx.clearRect(0, 0, L, H);
  for (const d of disques) {
    ctx.beginPath();
    d.contour.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](d.x + x, d.y + y));
    ctx.closePath();
    ctx.fillStyle = couleur(d.e.uicn);
    ctx.fill();
    // repère de forme : les espèces menacées ne se distinguent pas que par la couleur
    if (MENACE.includes(d.e.uicn)) {
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.55, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1.5, d.r * 0.16); ctx.strokeStyle = "#E7E1C8"; ctx.stroke();
    }
    if (d === survol) {
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r - 1.5, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = "#2C0C02"; ctx.stroke();
    }
  }
}

// l'animation dure moins de 5 secondes et peut être arrêtée
let debut = 0;
function boucle() {
  if (!images) debut = performance.now();
  simuler(); dessiner(); images++;
  if (performance.now() - debut < 4500 && images < 900) image = requestAnimationFrame(boucle);
  else terminer();
}

function terminer() {
  cancelAnimationFrame(image);
  for (let i = images; i < 900; i++) simuler();
  images = 900;
  boutonPause.hidden = true;
  dessiner();
}

boutonPause.addEventListener("click", () => { fige = true; terminer(); canvas.focus(); });

function montrer(d, x, y) {
  survol = d;
  if (!d) { bulle.hidden = true; dessiner(); return; }
  const e = d.e;
  bulle.replaceChildren(
    balise("strong", e.nom), latin(e.latin),
    balise("div", "Population : " + population(e.population)),
    balise("div", "UICN : " + e.uicn + " — " + (UICN[e.uicn] || "")));
  bulle.hidden = false;
  const w = bulle.offsetWidth, h = bulle.offsetHeight;
  bulle.style.left = Math.max(0, Math.min(x - w / 2, L - w)) + "px";
  bulle.style.top = Math.max(0, y - h - 8 > 0 ? y - h - 8 : Math.min(y + 12, H - h)) + "px";
  dessiner();
}

/* La bulle reste survolable et se ferme avec Échap */
let fermeture;
const garder = () => clearTimeout(fermeture);
const cacher = () => { garder(); fermeture = setTimeout(() => montrer(null), 300); };

function pointer(ev) {
  const cadre = canvas.getBoundingClientRect();
  const x = ev.clientX - cadre.left, y = ev.clientY - cadre.top;
  const d = disques.find(d => Math.hypot(d.x - x, d.y - y) <= d.r) || null;
  canvas.style.cursor = d ? "pointer" : "default";
  if (!d) return cacher();
  garder();
  if (d !== survol) montrer(d, x, y);
}

let rang = -1;
canvas.addEventListener("keydown", ev => {
  const sens = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
  if (!sens) return;
  ev.preventDefault();
  if (!fige && images < 900) terminer();
  const ordre = [...disques].sort((a, b) => a.e.nom.localeCompare(b.e.nom, "fr"));
  rang = rang < 0 ? 0 : (rang + sens + ordre.length) % ordre.length;
  const d = ordre[rang];
  montrer(d, d.x, d.y - d.r);
  annonce.textContent = `${d.e.nom}, population : ${population(d.e.population)}, ${UICN[d.e.uicn] || d.e.uicn}`;
});
addEventListener("keydown", ev => { if (ev.key === "Escape") montrer(null); });
canvas.addEventListener("blur", () => montrer(null));

canvas.addEventListener("pointermove", pointer);
canvas.addEventListener("pointerdown", pointer);
canvas.addEventListener("pointerleave", ev => { if (ev.pointerType === "mouse") cacher(); });
bulle.addEventListener("pointerenter", garder);
bulle.addEventListener("pointerleave", cacher);

let attente;
addEventListener("resize", () => {
  clearTimeout(attente);
  attente = setTimeout(() => {
    if (canvas.clientWidth !== L || Math.abs(canvas.clientHeight - H) > 60) creer();
  }, 250);
});

charger().then(lues => {
  especes = lues;
  creer();
});
