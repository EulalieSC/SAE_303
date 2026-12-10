// Espèces les plus menacées, à partir des vraies données (donnees.csv / donnees-secours.js).
// Réutilise lireCSV, preparer, population, latin, UICN et CSV_URL de commun.js (à charger avant).
// Deux usages :
//  - index.html : <ul id="courbes"> + lien #voir-plus → on n'affiche que les premières espèces, le lien mène à especes.html ;
//  - especes.html : <ul id="courbes" data-toutes> → on affiche la liste complète.
(function () {
  var liste = document.getElementById("courbes");
  if (!liste) return;
  var bouton = document.getElementById("voir-plus");   // absent sur especes.html
  var TOUTES = liste.hasAttribute("data-toutes");

  var PREMIERES = 3;   // cartes affichées sur la page d'accueil
  var ORDRE = ["CR", "EN", "VU", "NT", "LC", "DD", "NE"];
  // true : une espèce sans série réelle reçoit une courbe ILLUSTRATIVE (propre à l'espèce, mais inventée,
  // et signalée comme telle sur la carte). false : elle reçoit la courbe de position parmi les espèces.
  var COURBE_ILLUSTRATIVE = true;
  var NS = "http://www.w3.org/2000/svg";
  var W = 547, H = 255, COLONNES = 26;

  function el(nom, classe, texte) {
    var e = document.createElement(nom);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  }

  function lireBrut() {
    if (!CSV_URL) return Promise.resolve(window.CSV_SECOURS);
    return fetch(CSV_URL, { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .catch(function () { return window.CSV_SECOURS; });
  }

  // Séries par espèce : window.EVOL_CSV (fichier donnees-evolution.js), lignes « Binomial;Année;Population »
  var SERIES = {};
  if (window.EVOL_CSV) {
    lireCSV(window.EVOL_CSV).forEach(function (l) {
      var an = nombre(l["année"]), v = nombre(l["population"]);
      if (!l.binomial || !Number.isFinite(an) || !Number.isFinite(v)) return;
      (SERIES[l.binomial] = SERIES[l.binomial] || []).push([an, v]);
    });
    Object.keys(SERIES).forEach(function (k) { SERIES[k].sort(function (a, b) { return a[0] - b[0]; }); });
  }

  // Points d'une série mis à l'échelle dans le cadre du graphique
  function geometrie(serie) {
    var a0 = serie[0][0], a1 = serie[serie.length - 1][0];
    var vals = serie.map(function (p) { return p[1]; });
    var vMin = Math.min.apply(null, vals), vMax = Math.max.apply(null, vals);
    if (vMax === vMin) vMax = vMin + 1;
    return serie.map(function (p) {
      return [(p[0] - a0) / (a1 - a0 || 1) * W, H - 18 - ((p[1] - vMin) / (vMax - vMin)) * (H - 48)];
    });
  }

  // Courbe illustrative : toujours la même pour une espèce donnée (graine = nom latin), 26 points
  function illustree(latin) {
    var h = 1779033703;
    for (var i = 0; i < latin.length; i++) { h = Math.imul(h ^ latin.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    function hasard() { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }
    var v = [], y = hasard();
    for (var j = 0; j < COLONNES; j++) { y = Math.min(1, Math.max(0, y + (hasard() - 0.5) * 0.9)); v.push(y); }
    return v.map(function (y, j) { return [j / (COLONNES - 1) * W, H - 18 - y * (H - 48)]; });
  }

  lireBrut().then(function (texte) {
    var lignes = lireCSV(texte).filter(function (l) { return l.binomial && !/^total/i.test(l.binomial); });
    var especes = preparer(lignes).map(function (e, i) {
      e.connue = Number.isFinite(e.population) && e.population > 0;
      e.verifie = (lignes[i]["statut vérifié"] || "").toLowerCase() === "oui";
      e.photo = lignes[i]["photo"] || "";
      return e;
    });

    // Rang de population (de la moins nombreuse à la plus nombreuse), pour tracer la courbe
    var rang = especes.filter(function (e) { return e.connue; })
      .sort(function (a, b) { return a.population - b.population; });
    var n = rang.length;
    var lMin = Math.log10(rang[0].population), lMax = Math.log10(rang[n - 1].population);
    var pts = rang.map(function (e, i) {
      var y = H - 18 - ((Math.log10(e.population) - lMin) / (lMax - lMin)) * (H - 48);
      return [i / (n - 1) * W, y];
    });
    var courbe = pts.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");

    // Les plus menacées d'abord, puis les moins nombreuses
    especes.sort(function (a, b) {
      return ORDRE.indexOf(a.uicn) - ORDRE.indexOf(b.uicn) ||
        (b.connue - a.connue) ||
        (a.connue ? a.population - b.population : 0) ||
        a.nom.localeCompare(b.nom, "fr");
    });

    function carte(e, num) {
      var idx = rang.indexOf(e);
      var statut = (UICN[e.uicn] || e.uicn) + " (" + e.uicn + ")";
      var pct = e.connue
        ? Math.round(rang.filter(function (r) { return r.population > e.population; }).length / n * 100)
        : null;

      // Courbe propre à l'espèce si on a sa série ; sinon, courbe de position parmi toutes les espèces
      var serie = SERIES[e.latin];
      var propre = !!(serie && serie.length > 1);
      var illustratif = !propre && COURBE_ILLUSTRATIVE;
      var P = propre ? geometrie(serie) : illustratif ? illustree(e.latin) : pts;
      var chemin = (propre || illustratif) ? P.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ") : courbe;
      var N = P.length;
      function libelle(k) {
        if (illustratif) {
          var an = 2000 + k;
          if (!e.connue) return an + " (illustratif)";
          var v = e.population * (0.5 + (H - 18 - P[k][1]) / (H - 48));   // 0,5 à 1,5 × population du jeu de données
          v = v >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
          return an + " : ≈ " + population(v) + " (illustratif)";
        }
        return propre ? serie[k][0] + " : " + population(serie[k][1])
          : rang[k].nom + " : " + population(rang[k].population);
      }

      var li = el("li");
      var art = el("article", "courbe");
      art.setAttribute("aria-labelledby", "cn" + num);
      var titre = el("h3", "courbe-nom", e.nom);
      titre.id = "cn" + num;
      titre.tabIndex = -1;

      var photo = el("div", "vignette courbe-photo");
      photo.setAttribute("aria-hidden", "true");
      if (e.photo) {
        var img = el("img"); img.src = e.photo; img.alt = ""; img.loading = "lazy";
        img.addEventListener("error", function () { img.remove(); });
        photo.append(img);
      }

      var graphe = el("div", "graphe");
      var cadre = el("div", "graphe-cadre");
      graphe.append(cadre);
      var svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", propre
        ? "Évolution de la population de " + e.nom + " de " + serie[0][0] + " à " + serie[serie.length - 1][0] +
        " : de " + population(serie[0][1]) + " à " + population(serie[serie.length - 1][1]) + "."
        : illustratif ? "Courbe illustrative de " + e.nom + " : l'évolution réelle n'est pas disponible dans le jeu de données."
          : "Courbe de la population de toutes les espèces recensées, de la moins nombreuse à la plus nombreuse. " +
          (e.connue ? e.nom + " : " + population(e.population) + ", moins nombreuse que " + pct + " % des espèces."
            : "La population de " + e.nom + " n'est pas renseignée."));

      var s = '<rect class="cadre" width="' + W + '" height="' + H + '"/>';
      for (var i = 1; i < COLONNES - 1; i++) {
        var x = i * W / (COLONNES - 1);
        s += '<line class="col" x1="' + x + '" y1="0" x2="' + x + '" y2="' + H + '"/>';
      }
      s += '<polyline class="ligne" points="' + chemin + '"/>';
      if (!propre && !illustratif && e.connue) {
        s += '<line class="repere-fixe" x1="' + pts[idx][0] + '" x2="' + pts[idx][0] + '" y1="0" y2="' + H + '"/>';
        s += '<circle class="point-fixe" r="5" cx="' + pts[idx][0] + '" cy="' + pts[idx][1] + '"/>';
      }
      s += '<circle class="point" r="3.5"/>';
      svg.innerHTML = s;
      cadre.append(svg);

      var bulle = el("div", "graphe-bulle");
      bulle.hidden = true;
      bulle.setAttribute("aria-hidden", "true");
      cadre.append(bulle);
      var point = svg.querySelector(".point");

      function afficher(ev) {
        var r = svg.getBoundingClientRect();
        var x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)) * W, k = 0;
        for (var j = 1; j < N; j++) if (Math.abs(P[j][0] - x) < Math.abs(P[k][0] - x)) k = j;
        point.setAttribute("cx", P[k][0]); point.setAttribute("cy", P[k][1]);
        point.classList.add("actif");
        bulle.textContent = libelle(k);
        bulle.style.left = Math.min(80, Math.max(20, P[k][0] / W * 100)) + "%";
        bulle.style.top = P[k][1] / H * 100 + "%";
        bulle.hidden = false;
      }
      function masquer() { point.classList.remove("actif"); bulle.hidden = true; }
      svg.addEventListener("pointermove", afficher);
      svg.addEventListener("pointerdown", afficher);
      svg.addEventListener("pointerleave", masquer);
      svg.addEventListener("pointercancel", masquer);

      // Légende de l'axe vertical (à gauche, horizontale) et de l'axe horizontal (en bas à gauche)
      graphe.append(el("p", "graphe-y", "Population estimée (nombre d'individus)"));
      var axes = el("p", "graphe-axes");
      axes.append(el("span", "", propre || illustratif ? "→ Temps (années)" : "→ Espèces, de la moins à la plus nombreuse"));
      if (propre) axes.append(el("span", "", serie[0][0] + " – " + serie[serie.length - 1][0]));
      graphe.append(axes);

      var texte = el("p", "courbe-texte");
      texte.append(latin(e.latin),
        document.createTextNode("Statut UICN : " + statut + ". Population estimée : " + population(e.population) + ". "),
        document.createTextNode(propre
          ? "Évolution de " + serie[0][0] + " à " + serie[serie.length - 1][0] + " : de " + population(serie[0][1]) + " à " + population(serie[serie.length - 1][1]) + ". "
          : (e.connue ? "Moins nombreuse que " + pct + " % des espèces recensées. " : "") +
          (illustratif ? "Courbe illustrative : l'évolution réelle n'est pas disponible. " : "Évolution dans le temps : données non disponibles. ")),
        document.createTextNode(e.verifie ? "" : "Statut en cours de vérification."));

      art.append(titre, photo, graphe, texte);
      li.append(art);
      return li;
    }

    if (TOUTES) {
      // Page « toutes les espèces » : liste complète, de la plus à la moins menacée
      especes.forEach(function (e, i) { liste.append(carte(e, i)); });
      var total = document.getElementById("evolution-total");
      if (total) total.textContent = especes.length + " espèces, de la plus menacée à la moins menacée.";
      return;
    }

    // Page d'accueil : seulement les premières, puis un lien vers la page complète
    especes.slice(0, PREMIERES).forEach(function (e, i) { liste.append(carte(e, i)); });
    var reste = especes.length - PREMIERES;
    if (bouton && reste > 0) bouton.textContent = "Voir plus (" + reste + " autre" + (reste > 1 ? "s" : "") + " espèce" + (reste > 1 ? "s" : "") + ")";
    else if (bouton) bouton.hidden = true;
  });
})();
