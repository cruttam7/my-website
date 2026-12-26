// Runs before the page paints, so a visitor's chosen colours carry across pages without a flash.
try {
  var t = sessionStorage.getItem("trade");
  if (/^(trade|cafe|salon|care)$/.test(t || "")) document.documentElement.dataset.trade = t;
} catch (e) {}
