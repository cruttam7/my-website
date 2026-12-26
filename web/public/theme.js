// Runs before the page paints, so a visitor's chosen colours carry across pages without a flash.
// Pages made for one kind of business (like websites-for-barbers.html) keep their own colours.
try {
  var root = document.documentElement;
  var t = sessionStorage.getItem("trade");
  if (!root.hasAttribute("data-fixed-trade") && /^(trade|cafe|salon|care|barber|restaurant|nails|takeaway)$/.test(t || "")) root.dataset.trade = t;
} catch (e) {}
