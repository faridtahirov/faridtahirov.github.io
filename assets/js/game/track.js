/*
  Track: the black tape the robot drives on.

  The tape is a closed curve through a few control points
  (a Catmull-Rom spline). It is stored as many short straight
  pieces, which makes it easy to find the point of the tape
  closest to the robot's sensor.

  All sizes are in "floor units": the floor is 1000 x 620 units
  and the canvas scales it to whatever size the screen allows.
*/
(function (LineGame) {
  "use strict";

  var FLOOR_WIDTH = 1000;
  var FLOOR_HEIGHT = 620;
  var TAPE_WIDTH = 20;

  // Reflected light, 0-100, like the EV3 color sensor reports it
  var FLOOR_LIGHT = 62;
  var TAPE_LIGHT = 6;
  var SENSOR_SPOT = 6; // radius of the light spot the sensor sees

  var CONTROL_POINTS = [
    [170, 520], [430, 545], [600, 470], [690, 360], [830, 330],
    [905, 215], [810, 92], [610, 105], [480, 225], [335, 152],
    [165, 112], [95, 250], [100, 420]
  ];

  var SAMPLES_PER_SEGMENT = 40;

  function catmullRom(p0, p1, p2, p3, t) {
    var t2 = t * t;
    var t3 = t2 * t;
    function axis(i) {
      return 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t +
        (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 +
        (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3);
    }
    return { x: axis(0), y: axis(1) };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function Track() {
    var n = CONTROL_POINTS.length;
    var points = [];

    for (var i = 0; i < n; i++) {
      var p0 = CONTROL_POINTS[(i - 1 + n) % n];
      var p1 = CONTROL_POINTS[i];
      var p2 = CONTROL_POINTS[(i + 1) % n];
      var p3 = CONTROL_POINTS[(i + 2) % n];
      for (var j = 0; j < SAMPLES_PER_SEGMENT; j++) {
        points.push(catmullRom(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT));
      }
    }

    // distance along the tape at the start of every piece
    var along = [0];
    for (var k = 1; k <= points.length; k++) {
      var a = points[k - 1];
      var b = points[k % points.length];
      along.push(along[k - 1] + Math.hypot(b.x - a.x, b.y - a.y));
    }

    this.points = points;
    this.along = along;
    this.length = along[points.length];
    this.width = FLOOR_WIDTH;
    this.height = FLOOR_HEIGHT;
    this.tapeWidth = TAPE_WIDTH;
    this.floorLight = FLOOR_LIGHT;
    this.tapeLight = TAPE_LIGHT;
  }

  // Closest point of the tape's centre line to (x, y)
  Track.prototype.nearest = function (x, y) {
    var pts = this.points;
    var n = pts.length;
    var best = Infinity;
    var bestIndex = 0;
    var bestT = 0;

    for (var i = 0; i < n; i++) {
      var a = pts[i];
      var b = pts[(i + 1) % n];
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      var t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
      var px = a.x + t * dx - x;
      var py = a.y + t * dy - y;
      var d2 = px * px + py * py;
      if (d2 < best) {
        best = d2;
        bestIndex = i;
        bestT = t;
      }
    }

    var segmentLength = this.along[bestIndex + 1] - this.along[bestIndex];
    return {
      distance: Math.sqrt(best),
      along: this.along[bestIndex] + bestT * segmentLength
    };
  };

  // Position and direction of the tape at a distance `s` along it
  Track.prototype.pointAt = function (s) {
    var total = this.length;
    s = ((s % total) + total) % total;

    var low = 0;
    var high = this.points.length - 1;
    while (low < high) {
      var mid = (low + high + 1) >> 1;
      if (this.along[mid] <= s) low = mid;
      else high = mid - 1;
    }

    var a = this.points[low];
    var b = this.points[(low + 1) % this.points.length];
    var t = (s - this.along[low]) / (this.along[low + 1] - this.along[low]);
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: Math.atan2(b.y - a.y, b.x - a.x)
    };
  };

  // What the color sensor would read at (x, y), in reflected-light mode
  Track.prototype.reflectedLight = function (x, y) {
    var distance = this.nearest(x, y).distance;
    var half = TAPE_WIDTH / 2;
    // share of the light spot that falls on the tape (0 = all floor, 1 = all tape)
    var onTape = clamp((half + SENSOR_SPOT - distance) / (2 * SENSOR_SPOT), 0, 1);
    return FLOOR_LIGHT - onTape * (FLOOR_LIGHT - TAPE_LIGHT);
  };

  LineGame.Track = Track;
})(window.LineGame = window.LineGame || {});
