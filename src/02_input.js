// ---------------------------------------------------------------------------
// INPUT — keyboard + gamepad, mapped to abstract driving actions and menu
// navigation. Analog values are smoothed by the vehicle, not here.
// ---------------------------------------------------------------------------
G.Input = {
  keys: new Set(),
  pressedQ: new Set(),
  state: { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: 0, horn: 0, lookBack: 0, airRoll: 0 },
  pad: null,
  padPrev: [],
  usingPad: false,
  menuHandler: null,       // UI sets this to receive nav events
  bindings: {
    throttle: ['KeyW', 'ArrowUp'],
    brake: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    handbrake: ['Space'],
    nitro: ['ShiftLeft', 'ShiftRight', 'KeyN'],
    horn: ['KeyH'],
    lookBack: ['KeyB'],
    rollL: ['KeyQ'],
    rollR: ['KeyE'],
    camera: ['KeyC'],
    jump: ['KeyF', 'KeyJ'],
    reset: ['KeyR'],
    pause: ['Escape', 'KeyP'],
    lights: ['KeyL'],
  },
  init() {
    window.addEventListener('keydown', e => {
      if (e.repeat) { if (this._isGameKey(e.code)) e.preventDefault(); return; }
      this.keys.add(e.code); this.pressedQ.add(e.code); this.usingPad = false;
      if (this._isGameKey(e.code)) e.preventDefault();
      const nav = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'confirm', Space: 'confirm', Escape: 'back', Backspace: 'back' }[e.code];
      if (nav && this.menuHandler) this.menuHandler(nav, e);
      G.Audio && G.Audio.unlock();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('pointerdown', () => G.Audio && G.Audio.unlock());
  },
  _isGameKey(code) { return /^(Arrow|Space|Tab)/.test(code); },
  down(action) { const b = this.bindings[action]; for (const k of b) if (this.keys.has(k)) return true; return false; },
  pressed(action) { // edge-triggered, consumed on read
    const b = this.bindings[action];
    for (const k of b) if (this.pressedQ.has(k)) { this.pressedQ.delete(k); return true; }
    if (this._padPressed[action]) { this._padPressed[action] = false; return true; }
    return false;
  },
  _padPressed: {},
  endFrame() { this.pressedQ.clear(); for (const k in this._padPressed) this._padPressed[k] = false; },

  update() {
    const s = this.state;
    let steer = (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0);
    let throttle = this.down('throttle') ? 1 : 0, brake = this.down('brake') ? 1 : 0;
    let hb = this.down('handbrake') ? 1 : 0, nitro = this.down('nitro') ? 1 : 0;
    let horn = this.down('horn') ? 1 : 0, look = this.down('lookBack') ? 1 : 0;
    let roll = (this.down('rollR') ? 1 : 0) - (this.down('rollL') ? 1 : 0);

    // Gamepad (standard mapping)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && [...pads].find(x => x && x.connected);
    if (p) {
      const b = i => (p.buttons[i] ? p.buttons[i].value : 0);
      const ax = Math.abs(p.axes[0]) > 0.12 ? p.axes[0] : 0;
      const prev = this.padPrev;
      const edge = i => b(i) > 0.5 && !(prev[i] > 0.5);
      const any = ax !== 0 || p.buttons.some(x => x.pressed);
      if (any) this.usingPad = true;
      if (this.usingPad) {
        steer = steer || Math.sign(ax) * Math.pow(Math.abs(ax), 1.4);
        throttle = Math.max(throttle, b(7)); brake = Math.max(brake, b(6));
        hb = Math.max(hb, b(2), b(5)); nitro = Math.max(nitro, b(0), b(4) > 0.5 ? 1 : 0);
        look = Math.max(look, b(10)); horn = Math.max(horn, b(11));
      }
      if (edge(3)) this._padPressed.camera = true;
      if (edge(2)) this._padPressed.jump = true;
      if (edge(8)) this._padPressed.reset = true;
      if (edge(9)) this._padPressed.pause = true;
      if (this.menuHandler) {
        const ay = p.axes[1] || 0;
        if (edge(12) || (ay < -0.6 && !(this._ay < -0.6))) this.menuHandler('up');
        if (edge(13) || (ay > 0.6 && !(this._ay > 0.6))) this.menuHandler('down');
        if (edge(14) || (p.axes[0] < -0.6 && !(this._ax < -0.6))) this.menuHandler('left');
        if (edge(15) || (p.axes[0] > 0.6 && !(this._ax > 0.6))) this.menuHandler('right');
        if (edge(0)) this.menuHandler('confirm');
        if (edge(1)) this.menuHandler('back');
        this._ay = ay; this._ax = p.axes[0];
      }
      this.padPrev = p.buttons.map(x => x.value);
    }
    s.steer = M.clamp(steer, -1, 1); s.throttle = throttle; s.brake = brake; s.handbrake = hb;
    s.nitro = nitro; s.horn = horn; s.lookBack = look; s.airRoll = roll;
    return s;
  },
};
