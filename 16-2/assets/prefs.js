/* Apply saved reading preferences before first paint. Stored only in this browser (localStorage); nothing is sent anywhere. */
(function () {
  try {
    var r = document.documentElement, t = localStorage.getItem("c16theme"), f = localStorage.getItem("c16fs");
    if (t) r.setAttribute("data-theme", t);
    else if (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches) r.setAttribute("data-theme", "dark");
    if (f) r.style.setProperty("--fs", f);
    if (window.matchMedia && matchMedia("(min-width: 1500px)").matches && localStorage.getItem("c16dock") !== "closed") r.classList.add("gloss-docked");
  } catch (e) {}
})();
window.MathJax = {
  tex: { inlineMath: [['\\(','\\)']], displayMath: [['\\[','\\]']] },
  options: { enableMenu: false }
};
