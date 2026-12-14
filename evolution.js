// Section « Les espèces les plus menacées » : les premières espèces, de la plus à la moins menacée.
// Nombre de cartes : attribut data-max de <ul id="courbes"> (6 par défaut).
// Nécessite commun.js, donnees-evolution.js et graphique.js (à charger avant).
(function () {
  const liste = document.getElementById("courbes");
  if (!liste) return;
  const NB = Number(liste.dataset.max) || 6;
  const ORDRE = ["CR", "EN", "VU", "NT", "LC", "DD", "NE"];
  const connue = e => Number.isFinite(e.population) && e.population > 0;
  const el = (nom, classe, texte) => {
    const e = document.createElement(nom);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  };

  function carte(e, num) {
    const serie = window.serieEvolution(e.latin);
    const article = el("article", "courbe");
    article.setAttribute("aria-labelledby", "cn" + num);
    const titre = el("h3", "courbe-nom", e.nom);
    titre.id = "cn" + num;

    const photo = el("div", "vignette courbe-photo");
    photo.setAttribute("aria-hidden", "true");
    if (e.photo) {
      const img = el("img");
      img.src = e.photo; img.alt = ""; img.loading = "lazy";
      img.addEventListener("error", () => img.remove());
      photo.append(img);
    }

    const texte = el("p", "courbe-texte");
    texte.append(latin(e.latin),
      `Statut UICN : ${UICN[e.uicn] || e.uicn} (${e.uicn}). Population estimée : ${population(e.population)}. `,
      serie ? `Évolution de ${serie[0][0]} à ${serie.at(-1)[0]} : de ${population(serie[0][1])} à ${population(serie.at(-1)[1])}. ` : "",
      e.verifie ? "" : "Statut en cours de vérification.");

    article.append(titre, photo, window.graphiqueEvolution(e.latin, e.nom) || "", texte);
    const li = el("li");
    li.append(article);
    return li;
  }

  const lireBrut = !CSV_URL ? Promise.resolve(window.CSV_SECOURS)
    : fetch(CSV_URL, { cache: "no-store" }).then(r => { if (!r.ok) throw 0; return r.text(); }).catch(() => window.CSV_SECOURS);

  lireBrut.then(texte => {
    const lignes = lireCSV(texte).filter(l => l.binomial && !/^total/i.test(l.binomial));
    preparer(lignes)
      .map((e, i) => ({ ...e, verifie: (lignes[i]["statut vérifié"] || "").toLowerCase() === "oui", photo: lignes[i]["photo"] || "" }))
      .sort((a, b) => ORDRE.indexOf(a.uicn) - ORDRE.indexOf(b.uicn) || connue(b) - connue(a)
        || (connue(a) ? a.population - b.population : 0) || a.nom.localeCompare(b.nom, "fr"))
      .slice(0, NB)
      .forEach((e, i) => liste.append(carte(e, i)));
  });
})();
