const CSV_URL = null; // ex : "donnees.csv"

const MENACE = ["CR", "EN", "VU"]; // statuts menacés, affichés en #EA3A0B
const UICN = {
    LC: "Préoccupation mineure", NT: "Quasi menacée", VU: "Vulnérable", EN: "En danger",
    CR: "En danger critique", DD: "Données insuffisantes", NE: "Non évaluée"
};
const LOG_MIN = 1;

function lireCSV(texte) {
    texte = texte.replace(/^\uFEFF/, "");
    const entete = texte.split(/\r?\n/)[0];
    const sep = [";", "\t", ","].find(s => entete.includes(s)) || ",";
    const lignes = [[]]; let champ = "", guillemets = false;
    for (let i = 0; i < texte.length; i++) {
        const c = texte[i];
        if (guillemets) {
            if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; }
            else if (c === '"') guillemets = false;
            else champ += c;
        } else if (c === '"') guillemets = true;
        else if (c === sep) { lignes.at(-1).push(champ); champ = ""; }
        else if (c === "\n") { lignes.at(-1).push(champ); champ = ""; lignes.push([]); }
        else if (c !== "\r") champ += c;
    }
    lignes.at(-1).push(champ);
    const titres = lignes.shift().map(t => t.trim().toLowerCase());
    return lignes.map(l => Object.fromEntries(titres.map((t, i) => [t, (l[i] || "").trim()])));
}

function nombre(v) {
    const s = String(v || "").replace(/\s/g, "").replace(",", ".");
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

function preparer(lignes) {
    return lignes
        .filter(l => l.binomial && !/^total/i.test(l.binomial))
        .map(l => {
            const log = nombre(l.log);
            const population = Number.isFinite(log) ? nombre(l["sum de mediane"]) : NaN;
            return {
                latin: l.binomial,
                nom: l["nom commun"] || l.binomial,
                population,
                log: Number.isFinite(log) ? Math.max(log, LOG_MIN) : LOG_MIN,
                uicn: (l.uicn || "NE").toUpperCase()
            };
        });
}

const population = p => Number.isFinite(p)
    ? p.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) : "non renseignée";

function latin(texte) {
    const el = balise("i", texte); el.lang = "la"; return el;
}

function balise(nom, texte) {
    const el = document.createElement(nom); el.textContent = texte; return el;
}
