(function () {
  var scriptUrl = document.currentScript && document.currentScript.src;
  if (!scriptUrl) return;

  var params = new URL(scriptUrl).searchParams;
  var gaId = params.get("ga");
  var gtmId = params.get("gtm");
  if (!gaId && !gtmId) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };

  if (gaId) {
    window.gtag("js", new Date());
    window.gtag("config", gaId);
    var gaScript = document.createElement("script");
    gaScript.async = true;
    gaScript.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(gaId);
    document.head.appendChild(gaScript);
  }

  if (gtmId) {
    window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
    var gtmScript = document.createElement("script");
    gtmScript.async = true;
    gtmScript.src = "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(gtmId);
    document.head.appendChild(gtmScript);
  }
})();
