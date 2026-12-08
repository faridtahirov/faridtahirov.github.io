/*
  YouTube videos: the page shows a cover picture first and loads the
  real player only when it is clicked. The page stays fast, and without
  JavaScript the cover is a normal link to YouTube.
*/
(function () {
  "use strict";

  var covers = document.querySelectorAll("[data-youtube]");

  Array.prototype.forEach.call(covers, function (cover) {
    // if the thumbnail can't load, keep a plain black box with the play button
    var thumb = cover.querySelector("img");
    if (thumb) {
      thumb.addEventListener("error", function () {
        thumb.style.visibility = "hidden";
      });
    }

    cover.addEventListener("click", function (event) {
      event.preventDefault();
      var frame = document.createElement("iframe");
      frame.src = "https://www.youtube-nocookie.com/embed/" + cover.getAttribute("data-youtube") + "?autoplay=1";
      frame.title = cover.getAttribute("aria-label") || "Video";
      frame.allow = "accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture";
      frame.allowFullscreen = true;
      cover.replaceWith(frame);
    });
  });
})();
