/*
 * Marks the page with its edition, so an edition can have its own look:
 * <html data-edition="2027.1"> on /platform/2027.1/... and /platform/pt/2027.1/...
 * (edition-2027.css styles only [data-edition="2027.1"]).
 *
 * Runs at once (the script is loaded at the end of <body>) and again on every page of
 * Material's instant navigation (document$), which keeps <html> between pages.
 */
(function () {
  function mark() {
    var m = location.pathname.match(/\/(\d{4}\.\d)\//);
    if (m) document.documentElement.setAttribute("data-edition", m[1]);
    else document.documentElement.removeAttribute("data-edition");
  }
  mark();
  if (window.document$ && window.document$.subscribe) window.document$.subscribe(mark);
  else document.addEventListener("DOMContentLoaded", mark);
})();
