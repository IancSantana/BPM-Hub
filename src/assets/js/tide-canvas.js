(function () {
  function TideCanvasController() {
    this.rafId = null;
    this.lightningTimer = null;
    this.phase = 0;
    this.curLevelRatio = null;
    this.curAmp1 = null;
    this.curAmp2 = null;
    this.curSpeed1 = null;
    this.canvas = null;
    this.ctx = null;
    this.lightningEl = null;
    this.resizeObserver = null;
    this.resizeFallback = null;
    this.visibilityHandler = null;
    this.drops = [];
    this.shimmers = [];
    this.foamSpecs = [];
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
        yOffset: 10 + Math.random() * 64,
        r: 1.3 + Math.random() * 2.3,
        speed: 0.00055 + Math.random() * 0.0011,
        alpha: 0.18 + Math.random() * 0.28,
        drift: Math.random() * Math.PI * 2
      });
    }
  };

  TideCanvasController.prototype.ensureFoam = function (count) {
    while (this.foamSpecs.length < count) {
      this.foamSpecs.push({
        xRatio: Math.random(),
        phaseOffset: Math.random() * Math.PI * 2,
        r: 1.1 + Math.random() * 1.9,
        lift: 2 + Math.random() * 6,
        alpha: 0.28 + Math.random() * 0.36
      });
    }
    if (this.foamSpecs.length > count) {
      this.foamSpecs.length = count;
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
    if (!this.running || document.hidden) return;
    if (!this.getStage || !this.isEnabled || !this.isEnabled()) return;
    const stage = this.getStage();
    if (!stage || !stage.lightning || !this.lightningEl) return;

    const self = this;
    const delay = 2200 + Math.random() * 3000;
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

  TideCanvasController.prototype.refreshStage = function () {
    if (!this.running) return;
    this.scheduleLightning();
  };

  TideCanvasController.prototype.waveYAt = function (x, baseY, amp, freq, phaseOffset, speedMult) {
    return baseY
      + Math.sin(x * freq + this.phase * speedMult + phaseOffset) * amp
      + Math.cos(x * (freq * 1.62) - this.phase * (speedMult * 0.68) + phaseOffset * 0.5) * (amp * 0.36)
      + Math.sin(x * (freq * 0.55) + this.phase * (speedMult * 0.35)) * (amp * 0.22);
  };

  TideCanvasController.prototype.drawWaveLayer = function (ctx, w, h, baseY, amp, freq, phaseOffset, speedMult, fillStyle, strokeStyle, strokeWidth) {
    const step = Math.max(2, Math.min(4, Math.floor(w / 220) || 2));
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + step; x += step) {
      const clampedX = Math.min(x, w);
      ctx.lineTo(clampedX, this.waveYAt(clampedX, baseY, amp, freq, phaseOffset, speedMult));
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();

    if (strokeStyle) {
      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const clampedX = Math.min(x, w);
        const y = this.waveYAt(clampedX, baseY, amp, freq, phaseOffset, speedMult);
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

  TideCanvasController.prototype.renderScene = function (ctx, w, h, stage, animateStep) {
    ctx.clearRect(0, 0, w, h);

    const targetRatio = typeof stage.levelRatio === "number" ? stage.levelRatio : 0.6;
    const targetAmp1 = typeof stage.amp1 === "number" ? stage.amp1 : 13;
    const targetAmp2 = typeof stage.amp2 === "number" ? stage.amp2 : 8.5;
    const targetSpeed = typeof stage.speed1 === "number" ? stage.speed1 : 0.032;

    if (this.curLevelRatio === null || !animateStep) {
      this.curLevelRatio = targetRatio;
      this.curAmp1 = targetAmp1;
      this.curAmp2 = targetAmp2;
      this.curSpeed1 = targetSpeed;
    } else {
      const ease = 0.08;
      this.curLevelRatio += (targetRatio - this.curLevelRatio) * ease;
      this.curAmp1 += (targetAmp1 - this.curAmp1) * ease;
      this.curAmp2 += (targetAmp2 - this.curAmp2) * ease;
      this.curSpeed1 += (targetSpeed - this.curSpeed1) * ease;
    }

    // Céu e atmosfera costeira
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, stage.skyTop || "rgba(255,255,255,0)");
    skyGrad.addColorStop(1, stage.skyBottom || "rgba(14,116,144,0.16)");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Chuva nos estágios chuvoso e tempestade
    if (stage.rainCount > 0) {
      const scaled = Math.max(28, Math.min(150, Math.round((stage.rainCount * Math.max(320, w)) / 720)));
      this.ensureDrops(scaled);
      ctx.strokeStyle = stage.id === "tempestade" ? "rgba(226, 232, 240, 0.5)" : "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = stage.id === "tempestade" ? 1.45 : 1.15;
      const windX = stage.id === "tempestade" ? -4.8 : -1.9;
      ctx.beginPath();
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + windX, d.y + d.len);
        if (animateStep) {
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

    const baseY = h * this.curLevelRatio;

    // 1. Ondulação de fundo no horizonte
    const backGrad = ctx.createLinearGradient(0, baseY - this.curAmp2 - 18, 0, h);
    backGrad.addColorStop(0, stage.waveBackTop || stage.waveTop);
    backGrad.addColorStop(1, stage.waveBackBottom || stage.waveBottom);
    this.drawWaveLayer(ctx, w, h, baseY - 16, this.curAmp2 * 0.9, 0.011, 2.2, 0.58, backGrad, null, 0);

    // 2. Onda intermediária com crista suave
    const midGrad = ctx.createLinearGradient(0, baseY - this.curAmp2 - 6, 0, h);
    midGrad.addColorStop(0, stage.waveTop);
    midGrad.addColorStop(1, stage.waveBottom);
    this.drawWaveLayer(
      ctx,
      w,
      h,
      baseY - 4,
      this.curAmp2 * 1.12,
      0.0155,
      1.05,
      0.88,
      midGrad,
      stage.crestSoft || "rgba(255,255,255,0.52)",
      1.5
    );

    // 3. Onda frontal principal visível na janela costeira
    const frontGrad = ctx.createLinearGradient(0, baseY - this.curAmp1, 0, h);
    frontGrad.addColorStop(0, stage.waveFrontTop || stage.waveBottom);
    frontGrad.addColorStop(1, stage.waveBottom);
    this.drawWaveLayer(
      ctx,
      w,
      h,
      baseY + 8,
      this.curAmp1,
      0.0185,
      0,
      1.1,
      frontGrad,
      stage.crest || "rgba(255,255,255,0.92)",
      stage.id === "tempestade" ? 2.6 : 2.2
    );

    // 4. Espuma e brilhos de superfície acompanhando a crista
    const foamCount = stage.id === "tempestade" ? 18 : (stage.id === "chuva" ? 14 : 10);
    this.ensureFoam(foamCount);
    for (let i = 0; i < this.foamSpecs.length; i++) {
      const f = this.foamSpecs[i];
      const fx = f.xRatio * w;
      const fy = this.waveYAt(fx, baseY + 8, this.curAmp1, 0.0185, 0, 1.1) - f.lift * 0.45;
      const pulse = 0.45 + 0.55 * Math.sin(this.phase * 1.6 + f.phaseOffset);
      ctx.fillStyle = "rgba(255,255,255," + (f.alpha * pulse).toFixed(3) + ")";
      ctx.beginPath();
      ctx.ellipse(fx, fy, f.r * 2.2, Math.max(1, f.r * 0.85), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Reflexos na água profunda
    this.ensureShimmers(16);
    for (let i = 0; i < this.shimmers.length; i++) {
      const s = this.shimmers[i];
      if (animateStep) {
        s.xRatio = (s.xRatio + s.speed) % 1;
      }
      const sx = s.xRatio * w;
      const sy = baseY + 18 + s.yOffset + Math.sin(this.phase * 1.05 + s.drift) * 3.5;
      if (sy < h - 8) {
        const pulse = 0.5 + 0.5 * Math.sin(this.phase * 1.35 + s.drift);
        ctx.fillStyle = "rgba(255,255,255," + (s.alpha * pulse * 0.85).toFixed(3) + ")";
        ctx.beginPath();
        ctx.ellipse(sx, sy, s.r * 3.8, Math.max(1, s.r * 0.6), 0, 0, Math.PI * 2);
        ctx.fill();
      }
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

    if (this.width <= 1 || this.height <= 1) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 1 && rect.height > 1) {
        this.resize();
      }
    }

    const stage = this.getStage();
    this.renderScene(this.ctx, this.width, this.height, stage, !forceOnce);

    if (forceOnce) {
      this.rafId = null;
      return;
    }
    this.phase += this.curSpeed1 || stage.speed1;
    const self = this;
    this.rafId = requestAnimationFrame(function () {
      self.drawFrame();
    });
  };

  TideCanvasController.prototype.renderStatic = function (canvas, getStage) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx || !getStage) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width || 640);
    const h = Math.max(1, rect.height || 360);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = w;
    this.height = h;
    this.renderScene(ctx, w, h, getStage(), false);
  };

  TideCanvasController.prototype.start = function (canvas, lightningEl, getStage, isEnabled) {
    this.stop();
    if (!canvas || !getStage) return;
    if (!isEnabled || !isEnabled()) {
      this.renderStatic(canvas, getStage);
      return;
    }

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
    this.drops = [];
    this.shimmers = [];
    this.foamSpecs = [];
    this.canvas = null;
    this.ctx = null;
    this.lightningEl = null;
  };

  window.BPMTideCanvas = new TideCanvasController();
})();
