/*
  Robot: a two-wheeled robot seen from above, like our EV3.

  It drives like a tank: each wheel has its own speed.
  Same speeds = straight, left wheel faster = turn right,
  opposite speeds = spin on the spot.

  The color sensor sits in front of the wheels. On autopilot the
  robot follows the LEFT edge of the tape with a PID controller,
  the same idea as our MakeCode program:

    error = light - middle          (middle = halfway between tape and floor)
    turn  = KP * error + KI * sum + KD * change
    left wheel = speed + turn, right wheel = speed - turn
*/
(function (LineGame) {
  "use strict";

  var WHEEL_BASE = 52;      // distance between the wheels
  var SENSOR_AHEAD = 34;    // sensor distance in front of the wheel axle

  var MAX_SPEED = 190;      // floor units per second
  var REVERSE_SPEED = 100;
  var STEER = 75;           // extra wheel speed difference when steering
  var SPIN = 85;            // wheel speed when spinning on the spot
  var ACCELERATION = 700;   // how fast a wheel can change its speed

  var AUTO_SPEED = 150;
  var KP = 2.4;
  var KI = 0.6;
  var KD = 0.11;
  var LOST_AFTER = 0.6;     // seconds of floor-only readings before the line counts as lost

  function approach(current, target, maxStep) {
    if (current < target) return Math.min(target, current + maxStep);
    return Math.max(target, current - maxStep);
  }

  function Robot(track) {
    this.track = track;
    this.trail = [];
    this.reset(0);
  }

  // Put the robot on the tape at distance `s`, sensor on the left edge
  Robot.prototype.placeOnTape = function (s, reversed) {
    var point = this.track.pointAt(s + (reversed ? -SENSOR_AHEAD : SENSOR_AHEAD));
    var heading = reversed ? point.angle + Math.PI : point.angle;
    var half = this.track.tapeWidth / 2;

    // "left" of the direction of travel, in screen coordinates (y points down)
    var sensorX = point.x + Math.sin(heading) * half;
    var sensorY = point.y - Math.cos(heading) * half;

    this.heading = heading;
    this.x = sensorX - Math.cos(heading) * SENSOR_AHEAD;
    this.y = sensorY - Math.sin(heading) * SENSOR_AHEAD;
    this.left = 0;
    this.right = 0;
    this.integral = 0;
    this.lastError = 0;
    this.lostFor = 0;
  };

  Robot.prototype.reset = function (s) {
    this.placeOnTape(s || 0, false);
    this.trail.length = 0;
    this.light = this.track.reflectedLight(this.sensor().x, this.sensor().y);
  };

  Robot.prototype.sensor = function () {
    return {
      x: this.x + Math.cos(this.heading) * SENSOR_AHEAD,
      y: this.y + Math.sin(this.heading) * SENSOR_AHEAD
    };
  };

  // Put the robot back on the nearest bit of tape, facing the way it was going
  Robot.prototype.backOnLine = function () {
    var sensor = this.sensor();
    var near = this.track.nearest(sensor.x, sensor.y);
    var tapeAngle = this.track.pointAt(near.along).angle;
    var facingBack = Math.cos(this.heading - tapeAngle) < 0;
    this.placeOnTape(near.along + (facingBack ? SENSOR_AHEAD : -SENSOR_AHEAD), facingBack);
  };

  Robot.prototype.isNearLine = function (limit) {
    var sensor = this.sensor();
    return this.track.nearest(sensor.x, sensor.y).distance < limit;
  };

  // Wheel speeds from the arrow keys: forward is -1/0/1, turn is -1/0/1 (1 = right)
  Robot.prototype.manualTargets = function (forward, turn) {
    if (forward === 0) {
      return { left: turn * SPIN, right: -turn * SPIN };
    }
    var speed = forward > 0 ? MAX_SPEED : -REVERSE_SPEED;
    return { left: speed + turn * STEER, right: speed - turn * STEER };
  };

  // Wheel speeds from the PID controller
  Robot.prototype.autopilotTargets = function (dt) {
    var middle = (this.track.floorLight + this.track.tapeLight) / 2;
    var range = (this.track.floorLight - this.track.tapeLight) / 2;
    var error = this.light - middle;

    this.integral = Math.max(-40, Math.min(40, this.integral + error * dt));
    var change = (error - this.lastError) / dt;
    this.lastError = error;

    var turn = KP * error + KI * this.integral + KD * change;
    // slow down when the error is big, like before a corner
    var speed = AUTO_SPEED * (1 - 0.45 * Math.min(1, Math.abs(error) / range));
    return { left: speed + turn, right: speed - turn };
  };

  /*
    Move the robot forward in time by dt seconds.
    controls: { autopilot: bool, forward: -1..1, turn: -1..1 }
    Returns true if autopilot had to put the robot back on the line.
  */
  Robot.prototype.update = function (dt, controls) {
    var targets = controls.autopilot
      ? this.autopilotTargets(dt)
      : this.manualTargets(controls.forward, controls.turn);

    var step = ACCELERATION * dt;
    this.left = approach(this.left, targets.left, step);
    this.right = approach(this.right, targets.right, step);

    var speed = (this.left + this.right) / 2;
    this.heading += ((this.left - this.right) / WHEEL_BASE) * dt;
    this.x += Math.cos(this.heading) * speed * dt;
    this.y += Math.sin(this.heading) * speed * dt;

    // walls around the floor
    var margin = 30;
    this.x = Math.max(margin, Math.min(this.track.width - margin, this.x));
    this.y = Math.max(margin, Math.min(this.track.height - margin, this.y));

    var sensor = this.sensor();
    this.light = this.track.reflectedLight(sensor.x, sensor.y);

    if (Math.abs(speed) > 1 || Math.abs(this.left - this.right) > 1) {
      this.trail.push(sensor.x, sensor.y);
      if (this.trail.length > 1600) this.trail.splice(0, 2);
    }

    // autopilot: if only floor is seen for too long, the line is lost
    if (controls.autopilot) {
      this.lostFor = this.light > this.track.floorLight - 2 ? this.lostFor + dt : 0;
      if (this.lostFor > LOST_AFTER) {
        this.backOnLine();
        return true;
      }
    }
    return false;
  };

  Robot.prototype.isMoving = function () {
    return Math.abs(this.left) + Math.abs(this.right) > 2;
  };

  Robot.SENSOR_AHEAD = SENSOR_AHEAD;
  LineGame.Robot = Robot;
})(window.LineGame = window.LineGame || {});
