// Cartes, fiches et tableau : réutilise les fonctions de script.js (à charger avant).
window.addEventListener("load", function(){
  const ORDRE = ["CR","EN","VU","NT","LC","DD","NE"];
  const el = (nom, classe, texte) => {
    const e = document.createElement(nom);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  };

  async function lireBrut(){
    if (!CSV_URL) return window.CSV_SECOURS;
    try {
      const rep = await fetch(CSV_URL, {cache:"no-store"});
      if (!rep.ok) throw new Error(rep.status);
      return await rep.text();
    } catch (e){ return window.CSV_SECOURS; }
  }

  const simple = t => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

  lireBrut().then(texte => {
    const lignes = lireCSV(texte).filter(l => l.binomial && !/^total/i.test(l.binomial));
    const donnees = preparer(lignes).map((e, i) => {
      const l = lignes[i];
      return {...e,
        verifie: (l["statut vérifié"] || "").toLowerCase() === "oui",
        photo: l["photo"] || "",
        credit: l["crédit photo"] || "",
        wikipedia: l["wikipedia"] || "",
        description: l["description"] || "",
        faits: [
          ["Habitat", l["habitat"]],
          ["Alimentation", l["alimentation"]],
          ["Répartition", l["répartition"]],
          ["Menaces", l["menaces"]]
        ].filter(f => f[1])
      };
    });
    donnees.sort((a, b) => ORDRE.indexOf(a.uicn) - ORDRE.indexOf(b.uicn) || a.nom.localeCompare(b.nom, "fr"));
    const logMax = Math.max(...donnees.map(e => e.log));

    const grille = document.getElementById("grille");
    const fiche = el("dialog", "fiche");
    fiche.setAttribute("aria-labelledby", "fiche-titre");
    document.body.append(fiche);
    fiche.addEventListener("click", ev => { if (ev.target === fiche) fiche.close(); });
    let declencheur = null;
    fiche.addEventListener("close", () => declencheur && declencheur.focus());

    function image(e){
      const img = el("img");
      img.src = e.photo; img.alt = ""; img.loading = "lazy";
      img.addEventListener("error", () => img.remove()); // lien cassé : on retire l'image
      return img;
    }

    // Bannière de la fiche : même photo que la vignette, pleine largeur en haut de la popup
    function banniere(e){
      if (!e.photo) return null;
      const fig = el("figure", "banniere");
      const cadre = el("div", "vignette");
      const img = image(e);
      img.loading = "eager";
      // lien cassé : on retire la bannière et on rend à la croix sa place habituelle
      img.addEventListener("error", () => { fig.remove(); fiche.classList.remove("avec-photo"); });
      cadre.append(img);
      fig.append(cadre);
      const legende = el("figcaption");
      if (e.credit) legende.textContent = "Photo : " + e.credit;
      else {
        const a = el("a", "", "Wikimedia Commons");
        a.href = e.photo.replace("Special:FilePath/", "File:").replace(/\?.*$/, "");
        legende.append("Photo : ", a, " (auteur et licence sur la page du fichier, site externe)");
      }
      fig.append(legende);
      return fig;
    }

    for (const e of donnees){
      const menace = MENACE.includes(e.uicn);
      const carte = el("button", "carte" + (menace ? "" : " calme"));
      carte.type = "button";
      carte.setAttribute("aria-haspopup", "dialog");
      const v = el("span", "vignette");
      if (e.photo) v.append(image(e));   // sans photo (ou lien cassé) : le gris avec la croix reste
      carte.append(v);
      const nom = el("span", "nom"); nom.append(el("strong", "", e.nom), latin(e.latin));
      carte.append(nom, el("span", "etat", e.uicn + " · " + (UICN[e.uicn] || "") + (menace ? " (menacée)" : "")));
      carte.addEventListener("click", () => { declencheur = carte; ouvrir(e); });
      const li = el("li"); li.dataset.recherche = simple(e.nom + " " + e.latin);
      li.append(carte); grille.append(li);

      const tr = el("tr");
      const th = el("th", "", e.nom); th.scope = "row";
      const tdLatin = el("td"); tdLatin.append(latin(e.latin));
      tr.append(th, tdLatin, el("td", "", population(e.population)), el("td", "", e.uicn + " — " + (UICN[e.uicn] || "")));
      document.getElementById("lignes").append(tr);
    }

    const champ = document.getElementById("recherche");
    const compte = document.getElementById("compte");
    function filtrer(){
      const q = simple(champ.value.trim());
      let n = 0;
      for (const li of grille.children){ li.hidden = !li.dataset.recherche.includes(q); if (!li.hidden) n++; }
      compte.textContent = n ? n + (n > 1 ? " espèces affichées" : " espèce affichée") : "Aucune espèce trouvée";
    }
    champ.addEventListener("input", filtrer);
    filtrer();

    function ouvrir(e){
      const bandeau = banniere(e);
      fiche.className = "fiche" + (MENACE.includes(e.uicn) ? "" : " calme") + (bandeau ? " avec-photo" : "");
      const fermer = el("button", "fermer", "Fermer");
      fermer.type = "button";
      fermer.addEventListener("click", () => fiche.close());

      const corps = el("div", "fiche-corps");
      const titre = el("h2", "", e.nom); titre.id = "fiche-titre";
      corps.append(titre);

      const droite = el("div");
      const haut = el("div", "haut");
      haut.append(latin(e.latin), el("span", "badge", (UICN[e.uicn] || e.uicn) + " (" + e.uicn + ")"));
      droite.append(haut);

      if (e.wikipedia){
        const lien = el("a", "lien-wiki", "Page Wikipédia de " + e.nom + " (site externe)");
        lien.href = e.wikipedia;
        lien.hreflang = "fr";
        const p = el("p", "wiki"); p.append(lien);
        droite.append(p);
      }
      if (e.description) droite.append(el("p", "description", e.description));

      const blocPop = el("div", "bloc");
      blocPop.append(el("h3", "", "Population estimée"), el("div", "chiffre", population(e.population)));
      const points = el("div", "points");
      const pleins = Math.round(e.log / logMax * 10);
      for (let i = 0; i < 10; i++) points.append(el("i", i < pleins ? "" : "vide"));
      points.setAttribute("aria-hidden", "true");
      blocPop.append(points, el("p", "note", "Les points situent l'espèce par rapport aux autres, sur une échelle logarithmique (la même que la taille des disques)."));
      droite.append(blocPop);

      const graphe = window.graphiqueEvolution && graphiqueEvolution(e.latin, e.nom);
      if (graphe){
        const blocEvo = el("div", "bloc");
        blocEvo.append(el("h3", "", "Évolution de la population"), graphe);
        droite.append(blocEvo);
      }

      if (e.faits.length){
        const liste = el("div", "bloc faits");
        for (const [titre, texte] of e.faits){
          const f = el("div", "fait"); f.append(el("h3", "", titre), el("p", "", texte)); liste.append(f);
        }
        droite.append(liste);
      }

      const blocStatut = el("div", "bloc");
      blocStatut.append(el("h3", "", "Statut UICN"));
      const echelle = el("div", "echelle");
      for (const s of ["LC","NT","VU","EN","CR"]) echelle.append(el("span", s === e.uicn ? "actif" : "", s));
      echelle.setAttribute("aria-hidden", "true");
      blocStatut.append(el("p", "", e.uicn + " — " + (UICN[e.uicn] || "")));
      blocStatut.append(echelle, el("p", "note", e.verifie ? "Statut vérifié." : "Statut en cours de vérification."));
      droite.append(blocStatut);

      const voir = el("button", "bouton", "Voir sur la carte");
      voir.type = "button";
      voir.addEventListener("click", () => {
        fiche.close();
        if (window.voirSurCarte) window.voirSurCarte(e.latin);
      });
      droite.append(voir);

      corps.append(droite);
      fiche.replaceChildren(...(bandeau ? [fermer, bandeau, corps] : [fermer, corps]));
      fiche.showModal();
    }
  });
});