/*
  Shared header and footer.

  Every page has an empty <header data-include="header"> and
  <footer data-include="footer">. This script fills them in, so the
  menu and the GitHub link are written in one place only.
  The current page is taken from <body data-page="...">.
*/
(function () {
  "use strict";

  var config = window.SITE_CONFIG || { name: "Farid Tahirov" };
  var repoUrl = "https://github.com/" + config.githubUser + "/" + config.repoName;

  var PAGES = [
    { id: "home", href: "index.html", label: "Home" },
    { id: "about", href: "about.html", label: "About" },
    { id: "projects", href: "projects.html", label: "Projects" },
    { id: "game", href: "resume-game.html", label: "Résumé game" }
  ];

  // Small "branch" icon for links to the code repository
  var REPO_ICON =
    '<svg class="icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">' +
    '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
    '<circle cx="6" cy="5" r="2.25"/><circle cx="6" cy="19" r="2.25"/><circle cx="18" cy="7" r="2.25"/>' +
    '<path d="M6 7.25v9.5M18 9.25c0 4.6-6.4 3.6-10.9 7.7"/>' +
    "</g></svg>";

  function navLinks(currentPage) {
    return PAGES.map(function (page) {
      var current = page.id === currentPage ? ' aria-current="page"' : "";
      return '<li><a href="' + page.href + '"' + current + ">" + page.label + "</a></li>";
    }).join("");
  }

  function renderHeader(el, currentPage) {
    el.innerHTML =
      '<a class="skip-link" href="#main">Skip to content</a>' +
      '<div class="site-header__inner">' +
      '<a class="wordmark" href="index.html">' + config.name + "</a>" +
      '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>' +
      '<nav class="site-nav" id="site-nav" aria-label="Main">' +
      "<ul>" + navLinks(currentPage) + "</ul>" +
      '<a class="repo-link" href="' + repoUrl + '" title="Source code of this site on GitHub">' +
      REPO_ICON + "<span>GitHub</span></a>" +
      "</nav>" +
      "</div>";

    var toggle = el.querySelector(".nav-toggle");
    var nav = el.querySelector(".site-nav");

    function setOpen(open) {
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
    }

    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  function renderFooter(el) {
    var year = new Date().getFullYear();
    var extra = config.linkedin
      ? '<li><a href="' + config.linkedin + '">LinkedIn</a></li>'
      : "";

    el.innerHTML =
      '<div class="site-footer__inner">' +
      '<p class="site-footer__name">' + config.name + "</p>" +
      '<p class="site-footer__note">Computer Science at ADA University, Baku. ' +
      "This site is my individual project for SITE 1101, fall 2026.</p>" +
      '<ul class="site-footer__links">' +
      '<li><a href="' + repoUrl + '">' + REPO_ICON + "<span>Source code on GitHub</span></a></li>" +
      extra +
      "</ul>" +
      '<p class="site-footer__copy">© ' + year + " " + config.name + "</p>" +
      "</div>";
  }

  var currentPage = document.body.getAttribute("data-page");
  var header = document.querySelector('[data-include="header"]');
  var footer = document.querySelector('[data-include="footer"]');

  if (header) renderHeader(header, currentPage);
  if (footer) renderFooter(footer);

  // Any link marked with data-repo-link points to the repository
  var repoLinks = document.querySelectorAll("[data-repo-link]");
  for (var i = 0; i < repoLinks.length; i++) {
    repoLinks[i].href = repoUrl;
  }
})();
