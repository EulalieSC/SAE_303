// Carte des aires de répartition : clic sur une espèce, sa zone s'affiche.
// Réutilise script.js (lireCSV, preparer, UICN, MENACE, latin) et aires.js (CARTE).
window.addEventListener("load", function(){
  const C = window.CARTE;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.getElementById("carte-svg");
  if (!C || !svg) return;

  const svgEl = (nom, attrs, enfants) => {
    const e = document.createElementNS(NS, nom);
    for (const k in (attrs || {})) e.setAttribute(k, attrs[k]);
    (enfants || []).forEach(n => e.append(n));
    return e;
  };
  const el = (nom, classe, texte) => {
    const e = document.createElement(nom);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  };
  const simple = t => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

  /* --- projection : longitude corrigée du cosinus de la latitude moyenne --- */
  const K = 1000 / ((C.LON1 - C.LON0) * Math.cos(55 * Math.PI / 180));
  const LARG = 1000, HAUT = Math.round((C.LAT1 - C.LAT0) * K);
  const proj = ([lon, lat]) => [
    (lon - C.LON0) * Math.cos(55 * Math.PI / 180) * K,
    (C.LAT1 - lat) * K
  ];
  const f = n => Math.round(n * 10) / 10;

  const polygone = pts => "M" + pts.map(proj).map(p => f(p[0]) + " " + f(p[1])).join("L") + "Z";
  // contour aux coins arrondis (courbes entre les milieux des côtés)
  function arrondi(pts){
    const p = pts.map(proj), n = p.length;
    const mil = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let m = mil(p[n - 1], p[0]);
    let d = "M" + f(m[0]) + " " + f(m[1]);
    for (let i = 0; i < n; i++){
      const c = p[i], s = mil(p[i], p[(i + 1) % n]);
      d += "Q" + f(c[0]) + " " + f(c[1]) + " " + f(s[0]) + " " + f(s[1]);
    }
    return d + "Z";
  }

  const terres = C.TERRES.map(polygone).join("") + polygone(C.MER_NOIRE);

  svg.setAttribute("viewBox", `0 0 ${LARG} ${HAUT}`);
  svg.append(
    svgEl("defs", {}, [
      svgEl("clipPath", {id: "clip-terre"}, [svgEl("path", {d: terres, "clip-rule": "evenodd"})]),
      svgEl("mask", {id: "masque-mer", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: LARG, height: HAUT}, [
        svgEl("rect", {x: 0, y: 0, width: LARG, height: HAUT, fill: "#fff"}),
        svgEl("path", {d: terres, fill: "#000", "fill-rule": "evenodd"})
      ]),
      // contour irrégulier, comme la barre de menu
      svgEl("filter", {id: "rugueux-carte", x: "-5%", y: "-5%", width: "110%", height: "110%"}, [
        svgEl("feTurbulence", {type: "fractalNoise", baseFrequency: "0.025", numOctaves: "2", seed: "7"}),
        svgEl("feDisplacementMap", {in: "SourceGraphic", scale: "14"})
      ])
    ]),
    svgEl("rect", {class: "carte-mer", x: 0, y: 0, width: LARG, height: HAUT}),
    svgEl("path", {class: "carte-terre", d: terres, "fill-rule": "evenodd"})
  );

  const couche = svgEl("g", {id: "carte-zones"});
  const coucheTerre = svgEl("g", {"clip-path": "url(#clip-terre)"});
  const coucheMer = svgEl("g", {mask: "url(#masque-mer)"});
  svg.append(coucheMer, coucheTerre, couche);

  const noms = svgEl("g", {"aria-hidden": "true"});
  for (const [texte, lon, lat, type] of C.ETIQUETTES){
    const [x, y] = proj([lon, lat]);
    const t = svgEl("text", {class: "carte-nom " + type, x: f(x), y: f(y), "text-anchor": "middle"});
    t.textContent = texte;
    noms.append(t);
  }
  svg.append(noms);

  /* --- données des espèces --- */
  async function lireBrut(){
    if (!CSV_URL) return window.CSV_SECOURS;
    try {
      const rep = await fetch(CSV_URL, {cache: "no-store"});
      if (!rep.ok) throw new Error(rep.status);
      return await rep.text();
    } catch (e){ return window.CSV_SECOURS; }
  }

  const liste = document.getElementById("carte-liste");
  const info = document.getElementById("carte-info");
  const note = document.getElementById("carte-note");
  const champ = document.getElementById("carte-recherche");
  const compte = document.getElementById("carte-compte");
  const boutons = new Map();
  let courante = null;

  function afficher(e, defiler){
    courante = e;
    const menace = MENACE.includes(e.uicn);
    for (const [lat, b] of boutons) b.setAttribute("aria-pressed", String(lat === e.latin));

    coucheTerre.replaceChildren(); coucheMer.replaceChildren();
    const ids = C.AIRES[e.latin];
    const zones = (ids || []).map(id => C.ZONES[id]).filter(Boolean);
    for (const type of ["terre", "mer"]){
      const g = svgEl("g", {class: "carte-aire" + (menace ? " menace" : "")});
      const rugueux = svgEl("g", {filter: "url(#rugueux-carte)"});
      for (const z of zones.filter(z => z.type === type)) rugueux.append(svgEl("path", {class: "zone", d: arrondi(z.pts)}));
      g.append(rugueux);
      (type === "terre" ? coucheTerre : coucheMer).append(g);
    }

    const lieux = [...new Set(zones.map(z => z.nom))];
    info.replaceChildren();
    const titre = el("h3", "", e.nom);
    const badge = el("span", "badge", (UICN[e.uicn] || e.uicn) + " (" + e.uicn + ")");
    info.append(titre, latin(e.latin), badge);

    let texte;
    if (!ids) texte = "Zone de présence non renseignée pour cette espèce.";
    else if (!zones.length) texte = C.NOTES[e.latin] || "Aire hors de la carte.";
    else texte = "Zone indiquée : " + lieux.join(", ") + ".";
    note.replaceChildren(el("span", "", texte));
    if (zones.length && C.NOTES[e.latin]) note.append(el("span", "", C.NOTES[e.latin]));

    svg.setAttribute("aria-label", e.nom + " : " + (zones.length ? lieux.join(", ") : "aire hors de la carte"));
    if (defiler){
      document.getElementById("carte").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start"});
      titre.tabIndex = -1; titre.focus({preventScroll: true});
    }
  }

  lireBrut().then(texte => {
    const donnees = preparer(lireCSV(texte)).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
    for (const e of donnees){
      const b = el("button", "choix" + (MENACE.includes(e.uicn) ? " menace" : ""));
      b.type = "button";
      b.setAttribute("aria-pressed", "false");
      b.append(el("span", "pastille"), el("strong", "", e.nom), latin(e.latin));
      b.addEventListener("click", () => afficher(e));
      const li = el("li"); li.dataset.recherche = simple(e.nom + " " + e.latin);
      li.append(b); liste.append(li); boutons.set(e.latin, b);
    }

    function filtrer(){
      const q = simple(champ.value.trim());
      let n = 0;
      for (const li of liste.children){ li.hidden = !li.dataset.recherche.includes(q); if (!li.hidden) n++; }
      compte.textContent = n ? n + (n > 1 ? " espèces affichées" : " espèce affichée") : "Aucune espèce trouvée";
    }
    champ.addEventListener("input", filtrer);
    filtrer();

    document.getElementById("carte-effacer").addEventListener("click", () => {
      courante = null;
      for (const b of boutons.values()) b.setAttribute("aria-pressed", "false");
      coucheTerre.replaceChildren(); coucheMer.replaceChildren();
      info.replaceChildren(el("p", "", "Choisissez une espèce dans la liste."));
      note.replaceChildren();
      svg.setAttribute("aria-label", "Carte de l'Europe, aucune espèce sélectionnée");
    });

    // utilisée par le bouton « Voir sur la carte » des fiches (cartes.js)
    window.voirSurCarte = latinNom => {
      const e = donnees.find(d => d.latin === latinNom);
      if (e){ champ.value = ""; filtrer(); afficher(e, true); }
    };

    const depart = donnees.find(d => d.latin === "Canis lupus") || donnees[0];
    if (depart) afficher(depart);
  });
});
