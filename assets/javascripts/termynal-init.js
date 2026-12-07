// Animate `.termy` blocks on every page load, including pages reached through
// instant navigation. The generated markup already carries `data-termynal`,
// so a separate marker keeps a block from being initialized twice.
//
// Each block starts when it scrolls into view, not on page load: a block lower on the
// page would otherwise play while nobody looks at it, and the one in view would sit as a
// tall dark box with one line being typed. The delays are short so that a long output
// does not keep the box half empty for tens of seconds ("fast →" still skips it).
document$.subscribe(function () {
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      en.target._termynal.init();
    });
  }, { threshold: 0.25 }) : null;
  document.querySelectorAll(".termy:not([data-termy-init])").forEach(function (node) {
    node.setAttribute("data-termy-init", "");
    var t = new Termynal(node, { startDelay: 300, typeDelay: 40, lineDelay: 250, noInit: true });
    node._termynal = t;
    if (io) io.observe(node); else t.init();
  });
});
