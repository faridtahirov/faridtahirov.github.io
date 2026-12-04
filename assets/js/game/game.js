/*
  Résumé game: drive the robot over the yellow markers to unlock
  parts of the résumé. Uses Track (track.js) and Robot (robot.js).

  This file handles the page: keyboard and touch input, the game
  loop, drawing on the canvas, the EV3-style screen and the résumé list.
*/
(function (LineGame) {
  "use strict";

  var root = document.querySelector("[data-game]");
  if (!root || !LineGame.Track || !LineGame.Robot) return;

  var STEP = 1 / 120;       // physics runs 120 times per second
  var SCAN_RADIUS = 17;     // how close the sensor must get to a marker
  var BEST_KEY = "line-follower-best-time";

  var COLORS = {
    floor: "#e2e4df",
    seam: "#d4d7cf",
    tape: "#000000",
    marker: "#ffd100",
    surface: "#f3f4f1",
    ink: "#23292b",
    soft: "#7a8285",
    sensor: "#e0262c",
    lcd: "#b9c3a3",
    metal: "#545c60"
  };

  // ---------- Elements ----------

  var floorEl = root.querySelector(".game__floor");
  var canvas = floorEl.querySelector("canvas");
  var ctx = canvas.getContext("2d");
  var overlay = root.querySelector(".game__overlay");
  var toast = root.querySelector(".game__toast");
  var autopilotButton = root.querySelector('[data-action="autopilot"]');
  var soundButton = root.querySelector('[data-action="sound"]');
  var showAllButton = root.querySelector('[data-action="show-all"]');
  var result = root.querySelector(".game__result");
  var resultText = root.querySelector("[data-result-text]");
  var statusLight = root.querySelector(".status-light");
  var list = root.querySelector(".resume");
  var lcd = {
    light: root.querySelector('[data-lcd="light"]'),
    markers: root.querySelector('[data-lcd="markers"]'),
    time: root.querySelector('[data-lcd="time"]'),
    mode: root.querySelector('[data-lcd="mode"]')
  };
  var entries = Array.prototype.slice.call(root.querySelectorAll("[data-resume-entry]"));

  // ---------- Game objects ----------

  var track = new LineGame.Track();
  var robot = new LineGame.Robot(track);

  var markers = entries.map(function (entry, i) {
    var p = track.pointAt((track.length * (i + 0.6)) / entries.length);
    return { x: p.x, y: p.y, angle: p.angle, entry: entry, number: i + 1, scanned: false };
  });

  var state = {
    started: false,
    timing: false,
    finished: false,
    autopilot: false,
    sound: true,
    time: 0,
    movingTime: 0,
    onTapeTime: 0
  };

  var keys = { up: false, down: false, left: false, right: false };
  var scale = 1;
  var staticLayer = document.createElement("canvas");
  var needsDraw = true;
  var audio = null;
  var toastTimer = null;

  // ---------- Résumé list ----------

  entries.forEach(function (entry, i) {
    var note = document.createElement("p");
    note.className = "resume__locked";
    note.textContent = "Drive over marker " + (i + 1) + " to read this.";
    entry.appendChild(note);
  });

  function lockAll() {
    entries.forEach(function (entry) {
      entry.classList.add("is-locked");
      entry.classList.remove("is-new");
    });
  }

  function unlock(marker) {
    var entry = marker.entry;
    entry.classList.remove("is-locked");
    entry.classList.add("is-new");
    setTimeout(function () {
      entry.classList.remove("is-new");
    }, 1600);

    // scroll the list (not the page) so the new entry is visible
    if (list.scrollHeight > list.clientHeight) {
      list.scrollTop = entry.offsetTop;
    }
  }

  root.classList.add("is-playing");
  lockAll();

  // ---------- Sound: short square-wave beeps, like the EV3 speaker ----------

  function beep(frequency, ms) {
    if (!state.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      var now = audio.currentTime;
      var osc = audio.createOscillator();
      var gain = audio.createGain();
      osc.type = "square";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.05, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + ms / 1000);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + ms / 1000 + 0.02);
    } catch (error) {
      // no Web Audio in this browser: play silently
    }
  }

  // ---------- Game flow ----------

  function begin() {
    if (state.finished) return;
    if (!state.started) {
      state.started = true;
      overlay.hidden = true;
    }
    state.timing = true;
  }

  function setAutopilot(on) {
    if (state.finished) on = false;
    if (on) {
      begin();
      if (!robot.isNearLine(30)) robot.backOnLine();
      robot.integral = 0;
      robot.lastError = 0;
    }
    state.autopilot = on;
    autopilotButton.setAttribute("aria-pressed", String(on));
    needsDraw = true;
  }

  function showToast(text) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.hidden = true;
    }, 3200);
  }

  function scan(marker) {
    marker.scanned = true;
    unlock(marker);
    var title = marker.entry.querySelector("h3");
    showToast("Marker " + marker.number + ": " + (title ? title.textContent : "unlocked"));

    var done = markers.every(function (m) {
      return m.scanned;
    });
    if (done) finish();
    else beep(523, 120);
  }

  function readBest() {
    try {
      var value = parseFloat(window.localStorage.getItem(BEST_KEY));
      return isNaN(value) ? null : value;
    } catch (error) {
      return null;
    }
  }

  function saveBest(seconds) {
    try {
      window.localStorage.setItem(BEST_KEY, String(seconds));
    } catch (error) {
      // storage blocked: just don't remember the time
    }
  }

  function finish() {
    state.finished = true;
    state.timing = false;
    setAutopilot(false);
    beep(784, 300);

    var best = readBest();
    var isBest = best === null || state.time < best;
    if (isBest) saveBest(state.time);

    var share = state.movingTime > 0 ? Math.round((100 * state.onTapeTime) / state.movingTime) : 0;
    resultText.textContent =
      "All " + markers.length + " markers in " + formatTime(state.time) + ". " +
      "The sensor was over the tape " + share + "% of the time. " +
      (isBest
        ? "That's the best time on this device."
        : "Best time on this device: " + formatTime(best) + ".");
    result.hidden = false;
    result.focus();
    needsDraw = true;
  }

  function restart() {
    robot.reset(0);
    markers.forEach(function (m) {
      m.scanned = false;
    });
    lockAll();
    list.scrollTop = 0;
    state.timing = false;
    state.finished = false;
    state.time = 0;
    state.movingTime = 0;
    state.onTapeTime = 0;
    setAutopilot(false);
    result.hidden = true;
    toast.hidden = true;
    needsDraw = true;
    floorEl.focus();
  }

  function tick(dt) {
    var forward = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    var turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    var controls = state.finished
      ? { autopilot: false, forward: 0, turn: 0 }
      : { autopilot: state.autopilot, forward: forward, turn: turn };

    robot.update(dt, controls);

    if (state.timing) state.time += dt;
    if (robot.isMoving()) {
      needsDraw = true;
      if (state.timing) {
        state.movingTime += dt;
        if (robot.light < track.floorLight - 4) state.onTapeTime += dt;
      }
    }

    if (!state.finished) {
      var sensor = robot.sensor();
      for (var i = 0; i < markers.length; i++) {
        var m = markers[i];
        if (!m.scanned && Math.hypot(m.x - sensor.x, m.y - sensor.y) < SCAN_RADIUS) scan(m);
      }
    }
  }

  // ---------- Screen of the EV3 brick ----------

  function formatTime(seconds) {
    var m = Math.floor(seconds / 60);
    var s = seconds - m * 60;
    return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
  }

  var lastHud = 0;
  function updateHud(now) {
    if (now - lastHud < 100) return;
    lastHud = now;
    var scanned = markers.filter(function (m) {
      return m.scanned;
    }).length;
    lcd.light.textContent = String(Math.round(robot.light));
    lcd.markers.textContent = scanned + "/" + markers.length;
    lcd.time.textContent = formatTime(state.time);
    lcd.mode.textContent = state.finished ? "FINISH" : state.autopilot ? "auto" : "manual";

    var light = state.finished ? "finish" : state.autopilot ? "auto" : state.started ? "run" : "idle";
    statusLight.setAttribute("data-state", light);
  }

  // ---------- Drawing ----------

  function resize() {
    var width = floorEl.clientWidth;
    if (!width) return;
    var height = (width * track.height) / track.width;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    scale = canvas.width / track.width;
    buildStaticLayer();
    needsDraw = true;
  }

  // floor, tape and start line never change, so draw them once
  function buildStaticLayer() {
    staticLayer.width = canvas.width;
    staticLayer.height = canvas.height;
    var g = staticLayer.getContext("2d");
    g.setTransform(scale, 0, 0, scale, 0, 0);

    g.fillStyle = COLORS.floor;
    g.fillRect(0, 0, track.width, track.height);

    g.strokeStyle = COLORS.seam;
    g.lineWidth = 1.5;
    g.beginPath();
    for (var x = 125; x < track.width; x += 125) {
      g.moveTo(x, 0);
      g.lineTo(x, track.height);
    }
    for (var y = 125; y < track.height; y += 125) {
      g.moveTo(0, y);
      g.lineTo(track.width, y);
    }
    g.stroke();

    g.strokeStyle = COLORS.tape;
    g.lineWidth = track.tapeWidth;
    g.lineJoin = "round";
    g.beginPath();
    track.points.forEach(function (p, i) {
      if (i === 0) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    });
    g.closePath();
    g.stroke();

    // start line: a strip of white tape across the black one
    var start = track.pointAt(0);
    g.save();
    g.translate(start.x, start.y);
    g.rotate(start.angle);
    g.fillStyle = COLORS.surface;
    g.strokeStyle = COLORS.tape;
    g.lineWidth = 1.5;
    g.fillRect(-4, -track.tapeWidth / 2 - 8, 8, track.tapeWidth + 16);
    g.strokeRect(-4, -track.tapeWidth / 2 - 8, 8, track.tapeWidth + 16);
    g.restore();

    g.fillStyle = COLORS.ink;
    g.font = "700 16px Archivo, Arial, sans-serif";
    g.textAlign = "center";
    g.fillText("Start", start.x, start.y + 40);
  }

  function drawMarkers() {
    markers.forEach(function (m) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.globalAlpha = m.scanned ? 0.45 : 1;
      ctx.fillStyle = COLORS.marker;
      ctx.fillRect(-14, -14, 28, 28);
      ctx.lineWidth = 2;
      ctx.strokeStyle = COLORS.tape;
      ctx.strokeRect(-14, -14, 28, 28);
      ctx.restore();

      // number on the floor, on the outer side of the tape
      var nx = m.x - Math.sin(m.angle) * 30;
      var ny = m.y + Math.cos(m.angle) * 30;
      ctx.fillStyle = m.scanned ? COLORS.soft : COLORS.ink;
      ctx.font = "800 17px Archivo, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(m.scanned ? "✓" : String(m.number), nx, ny);
    });
  }

  function drawTrail() {
    var t = robot.trail;
    if (t.length < 4) return;
    ctx.strokeStyle = "rgba(224, 38, 44, 0.35)";
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(t[0], t[1]);
    for (var i = 2; i < t.length; i += 2) ctx.lineTo(t[i], t[i + 1]);
    ctx.stroke();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Same robot as on the home page, origin at the middle of the wheel axle
  function drawRobot() {
    var sensor = robot.sensor();
    var glow = ctx.createRadialGradient(sensor.x, sensor.y, 0, sensor.x, sensor.y, 16);
    glow.addColorStop(0, "rgba(224, 38, 44, 0.55)");
    glow.addColorStop(1, "rgba(224, 38, 44, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sensor.x, sensor.y, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(robot.x, robot.y);
    ctx.rotate(robot.heading);

    ctx.fillStyle = COLORS.tape;                       // wheels
    roundRect(-16, -31, 32, 10, 3);
    ctx.fill();
    roundRect(-16, 21, 32, 10, 3);
    ctx.fill();

    ctx.fillStyle = COLORS.metal;                      // gyro at the back
    ctx.fillRect(-38, -7, 9, 14);

    ctx.fillStyle = COLORS.surface;                    // body
    ctx.strokeStyle = COLORS.tape;
    ctx.lineWidth = 2.5;
    roundRect(-30, -22, 58, 44, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.lcd;                        // screen
    ctx.lineWidth = 1.5;
    roundRect(-22, -12, 18, 24, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.metal;                      // centre button
    roundRect(3, -6, 12, 12, 2);
    ctx.fill();

    ctx.fillStyle = COLORS.tape;                       // color sensor
    ctx.fillRect(28, -7, 11, 14);
    ctx.fillStyle = COLORS.sensor;
    ctx.beginPath();
    ctx.arc(34, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(staticLayer, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawMarkers();
    drawTrail();
    drawRobot();
  }

  // ---------- Main loop ----------

  var lastTime = null;
  var accumulator = 0;

  function frame(now) {
    if (lastTime === null) lastTime = now;
    accumulator += Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    while (accumulator >= STEP) {
      tick(STEP);
      accumulator -= STEP;
    }

    if (needsDraw) {
      draw();
      needsDraw = false;
    }
    updateHud(now);
    requestAnimationFrame(frame);
  }

  // ---------- Input ----------

  var KEYS = {
    ArrowUp: "up", KeyW: "up",
    ArrowDown: "down", KeyS: "down",
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right"
  };

  function releaseAll() {
    keys.up = keys.down = keys.left = keys.right = false;
  }

  floorEl.addEventListener("keydown", function (event) {
    var key = KEYS[event.code];
    if (key) {
      event.preventDefault();
      if (state.finished) return;
      keys[key] = true;
      if (state.autopilot) setAutopilot(false);
      begin();
    } else if (event.code === "Space") {
      event.preventDefault();
      setAutopilot(!state.autopilot);
    } else if (event.code === "KeyR") {
      restart();
    }
  });

  floorEl.addEventListener("keyup", function (event) {
    var key = KEYS[event.code];
    if (key) keys[key] = false;
  });

  floorEl.addEventListener("blur", releaseAll);
  floorEl.addEventListener("pointerdown", function () {
    floorEl.focus();
  });

  // on-screen buttons for phones: hold to drive
  Array.prototype.forEach.call(root.querySelectorAll("[data-drive]"), function (button) {
    var key = button.getAttribute("data-drive");
    function press(event) {
      event.preventDefault();
      if (state.finished) return;
      keys[key] = true;
      if (state.autopilot) setAutopilot(false);
      begin();
    }
    function release() {
      keys[key] = false;
    }
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("pointerleave", release);
    button.addEventListener("contextmenu", function (event) {
      event.preventDefault();
    });
  });

  root.querySelector('[data-action="start"]').addEventListener("click", function () {
    begin();
    floorEl.focus();
  });

  autopilotButton.addEventListener("click", function () {
    setAutopilot(!state.autopilot);
  });

  Array.prototype.forEach.call(root.querySelectorAll('[data-action="restart"]'), function (button) {
    button.addEventListener("click", restart);
  });

  soundButton.addEventListener("click", function () {
    state.sound = !state.sound;
    soundButton.setAttribute("aria-pressed", String(state.sound));
  });

  showAllButton.addEventListener("click", function () {
    var on = !root.classList.contains("show-all");
    root.classList.toggle("show-all", on);
    showAllButton.setAttribute("aria-pressed", String(on));
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      releaseAll();
      lastTime = null;
    }
  });

  // ---------- Start ----------

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(floorEl);
  } else {
    window.addEventListener("resize", resize);
  }
  resize();

  // redraw once the web font is ready, so the floor labels use it
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      buildStaticLayer();
      needsDraw = true;
    });
  }

  requestAnimationFrame(frame);
})(window.LineGame = window.LineGame || {});
