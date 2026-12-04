/*
  Home page: the robot drives along the tape once when the page loads
  and parks in the middle of the screen. With "reduce motion" turned on
  in the system settings it is simply placed there.
*/
(function () {
  "use strict";

  var svg = document.querySelector(".hero-track");
  if (!svg) return;

  var tape = svg.querySelector(".hero-track__tape");
  var robot = svg.querySelector(".hero-track__robot");
  var total = tape.getTotalLength();
  var PARK_X = 720; // centre of the viewBox, visible on every screen size

  // Find how far along the tape the robot reaches x = PARK_X
  function lengthAtX(x) {
    var low = 0;
    var high = total;
    for (var i = 0; i < 30; i++) {
      var mid = (low + high) / 2;
      if (tape.getPointAtLength(mid).x < x) low = mid;
      else high = mid;
    }
    return low;
  }

  function placeAt(length) {
    var p = tape.getPointAtLength(length);
    var ahead = tape.getPointAtLength(Math.min(length + 2, total));
    var angle = (Math.atan2(ahead.y - p.y, ahead.x - p.x) * 180) / Math.PI;
    robot.setAttribute("transform", "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ") rotate(" + angle.toFixed(1) + ")");
  }

  var parkAt = lengthAtX(PARK_X);
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduceMotion) {
    placeAt(parkAt);
    return;
  }

  var duration = 2600;
  var startTime = null;

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function frame(now) {
    if (startTime === null) startTime = now;
    var t = Math.min((now - startTime) / duration, 1);
    placeAt(parkAt * easeOutCubic(t));
    if (t < 1) requestAnimationFrame(frame);
  }

  placeAt(0);
  requestAnimationFrame(frame);
})();
