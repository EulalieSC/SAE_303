/* Menu burger : s'active uniquement avec JavaScript (sans JS, les liens restent visibles). */
(function () {
  "use strict";
  var barre = document.querySelector(".barre");
  var bouton = barre && barre.querySelector(".burger");
  var liste = barre && barre.querySelector("#menu-liens");
  if (!barre || !bouton || !liste) return;

  var mobile = window.matchMedia("(max-width: 42rem)");
  barre.classList.add("js-nav");

  function ouvrir(oui) {
    barre.classList.toggle("ouvert", oui);
    bouton.setAttribute("aria-expanded", oui ? "true" : "false");
  }

  bouton.addEventListener("click", function () {
    ouvrir(bouton.getAttribute("aria-expanded") !== "true");
  });

  liste.addEventListener("click", function (e) {
    if (e.target.closest("a")) ouvrir(false);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && barre.classList.contains("ouvert")) {
      ouvrir(false);
      bouton.focus();
    }
  });

  document.addEventListener("click", function (e) {
    if (!barre.contains(e.target)) ouvrir(false);
  });

  var changement = function () { ouvrir(false); };
  if (mobile.addEventListener) mobile.addEventListener("change", changement);
  else mobile.addListener(changement);
})();