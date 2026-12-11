// Graphique « évolution de la population » d'une espèce : courbe, grille, légendes et bulle au survol.
// Utilisé par les cartes (evolution.js) et par la fiche popup (cartes.js).
// Nécessite commun.js (lireCSV, nombre, population) et donnees-evolution.js (window.EVOL_CSV).
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const W = 547, H = 255, COLONNES = 26;
  let SERIES = null;

  // Séries par espèce : { "Nom latin": [[année, population], …] }
  function series() {
    if (SERIES) return SERIES;
    SERIES = {};
    for (const l of lireCSV(window.EVOL_CSV || "")) {
      const an = nombre(l["année"]), v = nombre(l["population"]);
      if (l.binomial && Number.isFinite(an) && Number.isFinite(v)) (SERIES[l.binomial] ||= []).push([an, v]);
    }
    for (const k in SERIES) SERIES[k].sort((a, b) => a[0] - b[0]);
    return SERIES;
  }

  window.serieEvolution = latin => (series()[latin] || []).length > 1 ? series()[latin] : null;

  const el = (nom, classe, texte) => {
    const e = document.createElement(nom);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  };

  // Retourne le bloc du graphique, ou null si l'espèce n'a pas de série
  window.graphiqueEvolution = function (latin, nom) {
    const serie = window.serieEvolution(latin);
    if (!serie) return null;
    const a0 = serie[0][0], a1 = serie.at(-1)[0];
    const vals = serie.map(p => p[1]);
    const vMin = Math.min(...vals), vMax = Math.max(...vals) || vMin + 1;
    const pts = serie.map(p => [(p[0] - a0) / (a1 - a0) * W, H - 18 - (p[1] - vMin) / (vMax - vMin || 1) * (H - 48)]);

    const graphe = el("div", "graphe");
    const cadre = el("div", "graphe-cadre");
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `Évolution de la population de ${nom} de ${a0} à ${a1} : de ${population(serie[0][1])} à ${population(serie.at(-1)[1])}.`);
    let s = `<rect width="${W}" height="${H}"/>`;
    for (let i = 1; i < COLONNES - 1; i++) s += `<line x1="${i * W / (COLONNES - 1)}" x2="${i * W / (COLONNES - 1)}" y2="${H}"/>`;
    s += `<polyline class="ligne" points="${pts.map(p => p.map(n => n.toFixed(1)).join(",")).join(" ")}"/><circle class="point" r="3.5"/>`;
    svg.innerHTML = s;

    const bulle = el("div", "graphe-bulle");
    bulle.hidden = true;
    bulle.setAttribute("aria-hidden", "true");
    const point = svg.querySelector(".point");

    // Au survol / au toucher : un point sur le sommet le plus proche, avec l'année et l'effectif
    const afficher = ev => {
      const r = svg.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)) * W;
      let k = 0;
      pts.forEach((p, j) => { if (Math.abs(p[0] - x) < Math.abs(pts[k][0] - x)) k = j; });
      point.setAttribute("cx", pts[k][0]);
      point.setAttribute("cy", pts[k][1]);
      point.classList.add("actif");
      bulle.textContent = `${serie[k][0]} : ${population(serie[k][1])}`;
      bulle.style.left = Math.min(80, Math.max(20, pts[k][0] / W * 100)) + "%";
      bulle.style.top = pts[k][1] / H * 100 + "%";
      bulle.hidden = false;
    };
    const masquer = () => { point.classList.remove("actif"); bulle.hidden = true; };
    for (const [type, f] of [["pointermove", afficher], ["pointerdown", afficher], ["pointerleave", masquer], ["pointercancel", masquer]]) svg.addEventListener(type, f);
    cadre.append(svg, bulle);

    // Légendes : flèche + population, flèche + temps, puis les années
    const axes = el("p", "graphe-axes");
    for (const [fleche, texte] of [["↑ ", "Population estimée (nombre d'individus)"], ["→ ", "Temps (années)"], ["", `${a0} – ${a1}`]]) {
      const ligne = el("span");
      if (fleche) {
        const f = el("span", "", fleche);
        f.setAttribute("aria-hidden", "true");
        ligne.append(f);
      }
      ligne.append(texte);
      axes.append(ligne);
    }
    graphe.append(cadre, axes);
    return graphe;
  };
})();