(function () {
  function TideCanvasController() {
    this.rafId = null;
    this.lightningTimer = null;
    this.phase = 0;
    this.canvas = null;
    this.ctx = null;
    this.lightningEl = null;
    this.resizeObserver = null;
    this.resizeFallback = null;
    this.visibilityHandler = null;
    this.motionQuery = null;
    this.motionHandler = null;
    this.drops = [];
    this.shimmers = [];
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.getStage = null;
    this.isEnabled = null;
    this.running = false;
  }

  TideCanvasController.prototype.prefersReduced = function () {
    try {
      return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (_) {
      return false;
    }
  };

  TideCanvasController.prototype.ensureDrops = function (targetCount) {
    if (targetCount <= 0) {
      this.drops = [];
      return;
    }
    while (this.drops.length < targetCount) {
      this.drops.push({
        x: Math.random() * Math.max(320, this.width + 80),
        y: Math.random() * Math.max(180, this.height),
        len: 10 + Math.random() * 14,
        speed: 3.4 + Math.random() * 4.8
      });
    }
    if (this.drops.length > targetCount) {
      this.drops.length = targetCount;
    }
  };

  TideCanvasController.prototype.ensureShimmers = function (count) {
    while (this.shimmers.length < count) {
      this.shimmers.push({
        xRatio: Math.random(),
        yOffset: 10 + Math.random() * 65,
        r: 1.2 + Math.random() * 2.2,
        speed: 0.0006 + Math.random() * 0.0012,
        alpha: 0.16 + Math.random() * 0.28,
        drift: Math.random() * Math.PI * 2
      });
    }
  };

  TideCanvasController.prototype.resize = function () {
    if (!this.canvas || !this.ctx) return;
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.running && this.rafId === null) {
      this.drawFrame(true);
    }
  };

  TideCanvasController.prototype.scheduleLightning = function () {
    if (this.lightningTimer !== null) {
      clearTimeout(this.lightningTimer);
      this.lightningTimer = null;
    }
    if (!this.running || document.hidden || this.prefersReduced()) return;
    if (!this.getStage || !this.isEnabled || !this.isEnabled()) return;
    const stage = this.getStage();
    if (!stage || !stage.lightning || !this.lightningEl) return;

    const self = this;
    const delay = 2400 + Math.random() * 3200;
    this.lightningTimer = setTimeout(function () {
      if (!self.running || document.hidden || !self.lightningEl || !document.body.contains(self.lightningEl)) {
        return;
      }
      if (self.getStage().lightning && self.isEnabled()) {
        self.lightningEl.classList.remove("flash");
        void self.lightningEl.offsetWidth;
        self.lightningEl.classList.add("flash");
      }
      self.scheduleLightning();
    }, delay);
  };

  TideCanvasController.prototype.drawWaveLayer = function (ctx, w, h, baseY, amp, freq, phaseOffset, speedMult, fillStyle, strokeStyle, strokeWidth) {
    const step = Math.max(2, Math.min(4, Math.floor(w / 220) || 2));
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + step; x += step) {
      const clampedX = Math.min(x, w);
      const y = baseY
        + Math.sin(clampedX * freq + this.phase * speedMult + phaseOffset) * amp
        + Math.cos(clampedX * (freq * 1.65) - this.phase * (speedMult * 0.65) + phaseOffset * 0.5) * (amp * 0.34);
      ctx.lineTo(clampedX, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();

    if (strokeStyle) {
      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const clampedX = Math.min(x, w);
        const y = baseY
          + Math.sin(clampedX * freq + this.phase * speedMult + phaseOffset) * amp
          + Math.cos(clampedX * (freq * 1.65) - this.phase * (speedMult * 0.65) + phaseOffset * 0.5) * (amp * 0.34);
        if (x === 0) ctx.moveTo(clampedX, y);
        else ctx.lineTo(clampedX, y);
      }
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = strokeWidth || 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  };

  TideCanvasController.prototype.drawFrame = function (forceOnce) {
    if (!this.running || document.hidden || !this.canvas || !document.body.contains(this.canvas)) {
      this.rafId = null;
      return;
    }
    if (!this.isEnabled || !this.isEnabled()) {
      this.stop();
      return;
    }

    const stage = this.getStage();
    const w = this.width;
    const h = this.height;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);

    // Subtle atmospheric sky sheen at the top
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, stage.skyTop || "rgba(255,255,255,0)");
    skyGrad.addColorStop(1, stage.skyBottom || "rgba(14,116,144,0.12)");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Rain behind crests for rain / storm
    if (stage.rainCount > 0) {
      const scaled = Math.max(28, Math.min(150, Math.round((stage.rainCount * Math.max(320, w)) / 720)));
      this.ensureDrops(scaled);
      ctx.strokeStyle = stage.id === "tempestade" ? "rgba(226, 232, 240, 0.48)" : "rgba(255, 255, 255, 0.40)";
      ctx.lineWidth = stage.id === "tempestade" ? 1.45 : 1.1;
      const windX = stage.id === "tempestade" ? -4.5 : -1.8;
      ctx.beginPath();
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + windX, d.y + d.len);
        if (!forceOnce && !this.prefersReduced()) {
          d.x += windX * 1.4;
          d.y += d.speed * (stage.id === "tempestade" ? 1.85 : 1.25);
          if (d.y > h) {
            d.y = -14;
            d.x = Math.random() * (w + 80);
          }
          if (d.x < -20) {
            d.x = w + 10;
          }
        }
      }
      ctx.stroke();
    } else if (this.drops.length) {
      this.drops = [];
    }

    const baseY = h * stage.levelRatio;

    // Back wave layer (depth)
    const backGrad = ctx.createLinearGradient(0, baseY - stage.amp2 - 14, 0, h);
    backGrad.addColorStop(0, stage.waveBackTop || stage.waveTop);
    backGrad.addColorStop(1, stage.waveBackBottom || stage.waveBottom);
    this.drawWaveLayer(ctx, w, h, baseY - 12, stage.amp2 * 0.92, 0.011, 2.2, 0.62, backGrad, null, 0);

    // Middle wave layer
    const midGrad = ctx.createLinearGradient(0, baseY - stage.amp2 - 6, 0, h);
    midGrad.addColorStop(0, stage.waveTop);
    midGrad.addColorStop(1, stage.waveBottom);
    this.drawWaveLayer(ctx, w, h, baseY - 4, stage.amp2 * 1.08, 0.015, 1.0, 0.9, midGrad, stage.crestSoft || "rgba(255,255,255,0.34)", 1.35);

    // Front wave layer (crisp coastal crest)
    const frontGrad = ctx.createLinearGradient(0, baseY - stage.amp1, 0, h);
    frontGrad.addColorStop(0, stage.waveFrontTop || stage.waveBottom);
    frontGrad.addColorStop(1, stage.waveBottom);
    this.drawWaveLayer(ctx, w, h, baseY + 4, stage.amp1, 0.018, 0, 1.06, frontGrad, stage.crest, stage.id === "tempestade" ? 2.4 : 2.0);

    // Gentle foam / water light streaks
    this.ensureShimmers(14);
    for (let i = 0; i < this.shimmers.length; i++) {
      const s = this.shimmers[i];
      if (!forceOnce && !this.prefersReduced()) {
        s.xRatio = (s.xRatio + s.speed) % 1;
      }
      const sx = s.xRatio * w;
      const sy = baseY + s.yOffset + Math.sin(this.phase * 1.05 + s.drift) * 3;
      if (sy < h - 8) {
        const pulse = 0.55 + 0.45 * Math.sin(this.phase * 1.35 + s.drift);
        ctx.fillStyle = "rgba(255,255,255," + (s.alpha * pulse * 0.78).toFixed(3) + ")";
        ctx.beginPath();
        ctx.ellipse(sx, sy, s.r * 3.4, Math.max(0.9, s.r * 0.55), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (forceOnce || this.prefersReduced()) {
      this.rafId = null;
      return;
    }
    this.phase += stage.speed1;
    const self = this;
    this.rafId = requestAnimationFrame(function () {
      self.drawFrame();
    });
  };

  TideCanvasController.prototype.start = function (canvas, lightningEl, getStage, isEnabled) {
    this.stop();
    if (!canvas || !isEnabled || !isEnabled()) return;

    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.lightningEl = lightningEl;
    this.getStage = getStage;
    this.isEnabled = isEnabled;
    this.running = true;
    this.resize();

    const self = this;
    if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(function () {
        self.resize();
      });
      this.resizeObserver.observe(canvas.parentElement);
    } else {
      this.resizeFallback = function () {
        self.resize();
      };
      window.addEventListener("resize", this.resizeFallback);
    }

    this.visibilityHandler = function () {
      if (document.hidden) {
        if (self.rafId !== null) {
          cancelAnimationFrame(self.rafId);
          self.rafId = null;
        }
        if (self.lightningTimer !== null) {
          clearTimeout(self.lightningTimer);
          self.lightningTimer = null;
        }
      } else if (self.running && self.canvas && document.body.contains(self.canvas)) {
        self.resize();
        self.scheduleLightning();
        if (self.rafId === null) {
          self.drawFrame();
        }
      }
    };
    document.addEventListener("visibilitychange", this.visibilityHandler);

    if (window.matchMedia) {
      this.motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.motionHandler = function () {
        if (self.motionQuery.matches) {
          if (self.rafId !== null) cancelAnimationFrame(self.rafId);
          self.rafId = null;
          if (self.lightningTimer !== null) clearTimeout(self.lightningTimer);
          self.lightningTimer = null;
        } else if (self.running && !document.hidden && self.canvas && document.body.contains(self.canvas) && self.rafId === null) {
          self.drawFrame();
          self.scheduleLightning();
        }
      };
      if (typeof this.motionQuery.addEventListener === "function") this.motionQuery.addEventListener("change", this.motionHandler);
      else if (typeof this.motionQuery.addListener === "function") this.motionQuery.addListener(this.motionHandler);
    }

    if (!document.hidden) {
      this.scheduleLightning();
      this.drawFrame();
    }
  };

  TideCanvasController.prototype.stop = function () {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.lightningTimer !== null) {
      clearTimeout(this.lightningTimer);
      this.lightningTimer = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.resizeFallback) {
      window.removeEventListener("resize", this.resizeFallback);
      this.resizeFallback = null;
    }
    if (this.visibilityHandler) {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.motionQuery && this.motionHandler) {
      if (typeof this.motionQuery.removeEventListener === "function") this.motionQuery.removeEventListener("change", this.motionHandler);
      else if (typeof this.motionQuery.removeListener === "function") this.motionQuery.removeListener(this.motionHandler);
    }
    this.motionQuery = null;
    this.motionHandler = null;
    this.drops = [];
    this.shimmers = [];
    this.canvas = null;
    this.ctx = null;
    this.lightningEl = null;
  };

  window.BPMTideCanvas = new TideCanvasController();
})();
