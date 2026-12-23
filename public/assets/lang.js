// Chargé sur la page française seulement : envoie vers /en/ les navigateurs qui ne préfèrent pas le français,
// sauf si la personne a déjà choisi sa langue (voir site.js).
(function () {
  var chosen = null;
  try { chosen = localStorage.getItem("lang"); } catch (e) {}
  var lang = chosen || navigator.language || "fr";
  if (!/^fr\b/i.test(lang)) location.replace("/en/" + location.hash);
})();
