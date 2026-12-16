// Applies a validated theme before first paint. This file is static and contains
// no user input; only one of the four known theme identifiers can be applied.
(function () {
	try {
		var valid = ["aurora", "daylight", "atelier", "terminal"];
		var saved = localStorage.getItem("pathway-theme");
		var preferred = window.matchMedia("(prefers-color-scheme: light)").matches
			? "daylight"
			: "aurora";
		var theme = valid.indexOf(saved) > -1 ? saved : preferred;
		document.documentElement.dataset.theme = theme;
		document.documentElement.style.colorScheme =
			theme === "aurora" || theme === "terminal" ? "dark" : "light";
	} catch (error) {
		document.documentElement.dataset.theme = "aurora";
	}
})();
