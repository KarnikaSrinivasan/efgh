(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // UI elements
  const mainMenu = document.getElementById('main-menu');
  const instructionsScreen = document.getElementById('instructions-screen');
  const levelScreen = document.getElementById('level-screen');
  const levelCompleteScreen = document.getElementById('level-complete-screen');
  const gameOverScreen = document.getElementById('game-over-screen');
  const pauseScreen = document.getElementById('pause-screen');
  const gameHud = document.getElementById('game-hud');
  const hudLevelLabel = document.getElementById('hud-level-label');
  const hudSupply = document.getElementById('hud-supply');
  const hudChuteA = document.getElementById('hud-chute-a');
  const hudChuteB = document.getElementById('hud-chute-b');
  const hudAlignment = document.getElementById('hud-alignment');
  const hudBalance = document.getElementById('hud-balance');
  const hudProgress = document.getElementById('hud-progress');
  const hudTimer = document.getElementById('hud-timer');

  const btnPlay = document.getElementById('btn-play');
  const btnLevels = document.getElementById('btn-levels');
  const btnInstructions = document.getElementById('btn-instructions');
  const btnSound = document.getElementById('btn-sound');
  const btnInstructionsBack = document.getElementById('btn-instructions-back');
  const btnLevelsBack = document.getElementById('btn-levels-back');
  const btnNextLevel = document.getElementById('btn-next-level');
  const completeMessage = document.getElementById('complete-message');
  const btnCompleteMenu = document.getElementById('btn-complete-menu');
  const btnRestartLevel = document.getElementById('btn-restart-level');
  const btnGameoverMenu = document.getElementById('btn-gameover-menu');
  const btnPause = document.getElementById('btn-pause');
  const btnResume = document.getElementById('btn-resume');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnPauseMenu = document.getElementById('btn-pause-menu');
  const btnHudMenu = document.getElementById('btn-hud-menu');
  const levelButtons = document.querySelectorAll('.level-btn');

  let width = 0;
  let height = 0;
  let lastTime = 0;
  let elapsedTime = 0;

  let soundEnabled = true;
  let gameState = 'menu'; // 'menu' | 'instructions' | 'levels' | 'playing' | 'complete' | 'gameover'
  let currentLevel = 1;
  let unlockedLevel = 1;
  let levelTimer = 60;
  const mousePos = { x: -1, y: -1 };
  const keysPressed = new Set();

  const collimators = [
    {
      id: 1,
      xNorm: 0.35,
      yNorm: 0.5,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVel: 0,
      outletSpread: 0.38,
      radius: 26,
      selected: false,
      initialized: false,
      beamTimer: 0,
    },
  ];
  let dragMode = null; // null | 'move' | 'rotate'
  let draggedCollimator = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  const outputChutes = {
    upper: { label: 'CHUTE A', flow: 0, hitsThisFrame: 0, minFlow: 0.35 },
    lower: { label: 'CHUTE B', flow: 0, hitsThisFrame: 0, minFlow: 0.35 },
  };
  const floodgates = [];
  const targetApertures = [
    { id: 1, xNorm: 0.78, yNorm: 0.28, x: 0, y: 0, radius: 26, charge: 0, aligned: false, hitsThisFrame: 0, missFlash: 0 },
    { id: 2, xNorm: 0.86, yNorm: 0.5, x: 0, y: 0, radius: 28, charge: 0, aligned: false, hitsThisFrame: 0, missFlash: 0 },
    { id: 3, xNorm: 0.78, yNorm: 0.72, x: 0, y: 0, radius: 26, charge: 0, aligned: false, hitsThisFrame: 0, missFlash: 0 },
  ];

  const stars = [];
  const particles = [];
  const channelParticles = [];
  const beamParticles = [];
  const fxParticles = [];
  let beamSoundCooldown = 0;
  let moveSoundCooldown = 0;
  const STAR_COUNT = 120;
  const PARTICLE_COUNT = 45;
  const CHANNEL_PARTICLE_COUNT = 90;

  // Lightweight Web Audio click feedback
  let audioCtx = null;
  function playUiSound(freq = 520, duration = 0.06) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        audioCtx = new AudioContext();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors if blocked by browser policy
    }
  }

  function playAlignChime() {
    playUiSound(587.33, 0.12);
    setTimeout(() => playUiSound(880, 0.16), 70);
  }

  function playFloodgateSound(isOpen) {
    playUiSound(isOpen ? 330 : 196, 0.14);
  }

  function playLevelCompleteFanfare() {
    playUiSound(523.25, 0.12);
    setTimeout(() => playUiSound(659.25, 0.12), 90);
    setTimeout(() => playUiSound(783.99, 0.14), 180);
    setTimeout(() => playUiSound(1046.5, 0.22), 270);
  }

  function spawnAlignBurst(x, y) {
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16;
      const spd = 60 + Math.random() * 80;
      fxParticles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.55,
        size: 2.5,
      });
    }
  }

  function refreshLevelButtons() {
    levelButtons.forEach((btn) => {
      const lvl = Number(btn.dataset.level) || 1;
      const isUnlocked = lvl <= unlockedLevel;
      btn.disabled = !isUnlocked;
      btn.classList.toggle('unlocked', isUnlocked);
      btn.classList.toggle('locked', !isUnlocked);
    });
  }

  function setScreen(state) {
    gameState = state;
    mainMenu.classList.toggle('hidden', state !== 'menu');
    instructionsScreen.classList.toggle('hidden', state !== 'instructions');
    levelScreen.classList.toggle('hidden', state !== 'levels');
    levelCompleteScreen.classList.toggle('hidden', state !== 'complete');
    gameOverScreen.classList.toggle('hidden', state !== 'gameover');
    pauseScreen.classList.toggle('hidden', state !== 'paused');
    gameHud.classList.toggle('hidden', state !== 'playing' && state !== 'paused');
    if (state === 'levels') {
      refreshLevelButtons();
    }
  }

  function configureLevel(levelNumber) {
    targetApertures.length = 0;
    collimators.length = 0;
    floodgates.length = 0;
    const pf = getPlayfieldBounds();

    if (levelNumber === 1) {
      collimators.push({
        id: 1,
        xNorm: 0.3,
        yNorm: 0.66,
        x: pf.x + pf.w * 0.3,
        y: pf.y + pf.h * 0.66,
        vx: 0,
        vy: 0,
        angle: -0.85,
        angularVel: 0,
        outletSpread: 0.38,
        radius: 26,
        selected: false,
        initialized: true,
        beamTimer: 0,
      });
      targetApertures.push({
        id: 1,
        xNorm: 0.84,
        yNorm: 0.5,
        x: 0,
        y: 0,
        radius: 30,
        charge: 0,
        aligned: false,
        hitsThisFrame: 0,
        missFlash: 0,
      });
    } else {
      collimators.push(
        {
          id: 1,
          xNorm: 0.26,
          yNorm: 0.34,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          angle: 0.45,
          angularVel: 0,
          outletSpread: 0.36,
          radius: 25,
          selected: false,
          initialized: false,
          beamTimer: 0,
        },
        {
          id: 2,
          xNorm: 0.26,
          yNorm: 0.68,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          angle: -0.45,
          angularVel: 0,
          outletSpread: 0.36,
          radius: 25,
          selected: false,
          initialized: false,
          beamTimer: 0,
        }
      );
      targetApertures.push(
        { id: 1, xNorm: 0.78, yNorm: 0.26, x: 0, y: 0, radius: 26, charge: 0, aligned: false, hitsThisFrame: 0, missFlash: 0 },
        { id: 2, xNorm: 0.86, yNorm: 0.5, x: 0, y: 0, radius: 28, charge: 0, aligned: false, hitsThisFrame: 0, missFlash: 0 },
        { id: 3, xNorm: 0.78, yNorm: 0.74, x: 0, y: 0, radius: 26, charge: 0, aligned: false, hitsThisFrame: 0, missFlash: 0 }
      );
      floodgates.push(
        {
          xNorm: 0.54,
          yNorm: 0.36,
          x: 0,
          y: 0,
          w: 18,
          h: 74,
          hitFlash: 0,
          state: 'closed', // 'closed' | 'warning_open' | 'open' | 'warning_close'
          timer: 0,
        },
        {
          xNorm: 0.54,
          yNorm: 0.64,
          x: 0,
          y: 0,
          w: 18,
          h: 74,
          hitFlash: 0,
          state: 'open',
          timer: 0,
        }
      );
    }
  }

  function startLevel(levelNumber) {
    currentLevel = levelNumber;
    levelTimer = levelNumber === 1 ? 60 : 90;
    hudLevelLabel.textContent = `LEVEL ${currentLevel}`;
    keysPressed.clear();
    dragMode = null;
    draggedCollimator = null;
    configureLevel(levelNumber);
    outputChutes.upper.flow = 0;
    outputChutes.upper.hitsThisFrame = 0;
    outputChutes.lower.flow = 0;
    outputChutes.lower.hitsThisFrame = 0;
    beamParticles.length = 0;
    setScreen('playing');
  }

  function bindUI() {
    btnPlay.addEventListener('click', () => {
      playUiSound(640, 0.08);
      startLevel(1);
    });

    btnInstructions.addEventListener('click', () => {
      playUiSound(520, 0.06);
      setScreen('instructions');
    });

    btnLevels.addEventListener('click', () => {
      playUiSound(520, 0.06);
      setScreen('levels');
    });

    btnSound.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      btnSound.textContent = `Sound: ${soundEnabled ? 'ON' : 'OFF'}`;
      if (soundEnabled) playUiSound(700, 0.06);
    });

    btnInstructionsBack.addEventListener('click', () => {
      playUiSound(440, 0.06);
      setScreen('menu');
    });

    btnLevelsBack.addEventListener('click', () => {
      playUiSound(440, 0.06);
      setScreen('menu');
    });

    btnHudMenu.addEventListener('click', () => {
      playUiSound(440, 0.06);
      setScreen('menu');
    });

    btnNextLevel.addEventListener('click', () => {
      playUiSound(680, 0.08);
      startLevel(currentLevel + 1);
    });

    btnCompleteMenu.addEventListener('click', () => {
      playUiSound(440, 0.06);
      setScreen('menu');
    });

    btnRestartLevel.addEventListener('click', () => {
      playUiSound(640, 0.08);
      startLevel(currentLevel);
    });

    btnGameoverMenu.addEventListener('click', () => {
      playUiSound(440, 0.06);
      setScreen('menu');
    });

    btnPause.addEventListener('click', () => {
      if (gameState === 'playing') {
        playUiSound(440, 0.06);
        setScreen('paused');
      }
    });

    btnResume.addEventListener('click', () => {
      if (gameState === 'paused') {
        playUiSound(640, 0.06);
        setScreen('playing');
      }
    });

    btnPauseRestart.addEventListener('click', () => {
      playUiSound(640, 0.08);
      startLevel(currentLevel);
    });

    btnPauseMenu.addEventListener('click', () => {
      playUiSound(440, 0.06);
      setScreen('menu');
    });

    levelButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const lvl = Number(btn.dataset.level) || 1;
        if (lvl > unlockedLevel) return;
        playUiSound(640, 0.08);
        startLevel(lvl);
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (gameState === 'playing') {
          playUiSound(440, 0.06);
          setScreen('paused');
          return;
        }
        if (gameState === 'paused') {
          playUiSound(640, 0.06);
          setScreen('playing');
          return;
        }
        if (gameState !== 'menu') {
          playUiSound(440, 0.06);
          setScreen('menu');
          return;
        }
      }
      if (gameState === 'playing') {
        const key = e.key.toLowerCase();
        if (
          ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'q', 'e'].includes(
            key
          )
        ) {
          e.preventDefault();
          keysPressed.add(key);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      keysPressed.delete(e.key.toLowerCase());
    });

    canvas.addEventListener('mousedown', (e) => {
      if (gameState !== 'playing' || e.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;

      // Check rotation handle of currently selected collimator first
      for (const c of collimators) {
        if (!c.selected) continue;
        const handleDist = c.radius + 26;
        const hx = c.x + Math.cos(c.angle) * handleDist;
        const hy = c.y + Math.sin(c.angle) * handleDist;
        if (Math.hypot(clickX - hx, clickY - hy) <= 12) {
          dragMode = 'rotate';
          draggedCollimator = c;
          playUiSound(740, 0.05);
          return;
        }
      }

      let hit = false;
      for (const c of collimators) {
        const dist = Math.hypot(clickX - c.x, clickY - c.y);
        if (dist <= c.radius + 14) {
          c.selected = true;
          hit = true;
          dragMode = 'move';
          draggedCollimator = c;
          dragOffsetX = clickX - c.x;
          dragOffsetY = clickY - c.y;
          canvas.style.cursor = 'grabbing';
          playUiSound(680, 0.06);
        } else {
          c.selected = false;
        }
      }
      if (!hit) {
        dragMode = null;
        draggedCollimator = null;
        playUiSound(360, 0.04);
      }
    });

    window.addEventListener('mouseup', () => {
      dragMode = null;
      draggedCollimator = null;
      canvas.style.cursor = 'default';
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (gameState !== 'playing') return;
        const selected = collimators.find((c) => c.selected);
        if (!selected) return;
        e.preventDefault();
        selected.angle += Math.sign(e.deltaY) * 0.12;
      },
      { passive: false }
    );

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      mousePos.x = e.clientX - rect.left;
      mousePos.y = e.clientY - rect.top;

      if (gameState === 'playing' && draggedCollimator) {
        const pf = getPlayfieldBounds();
        const margin = draggedCollimator.radius + 6;
        if (dragMode === 'move') {
          draggedCollimator.x = Math.max(
            pf.x + margin,
            Math.min(pf.x + pf.w - margin, mousePos.x - dragOffsetX)
          );
          draggedCollimator.y = Math.max(
            pf.y + margin,
            Math.min(pf.y + pf.h - margin, mousePos.y - dragOffsetY)
          );
          draggedCollimator.vx = 0;
          draggedCollimator.vy = 0;
        } else if (dragMode === 'rotate') {
          draggedCollimator.angle = Math.atan2(
            mousePos.y - draggedCollimator.y,
            mousePos.x - draggedCollimator.x
          );
        }
      } else if (gameState === 'playing') {
        const overHandle = collimators.some((c) => {
          if (!c.selected) return false;
          const hx = c.x + Math.cos(c.angle) * (c.radius + 26);
          const hy = c.y + Math.sin(c.angle) * (c.radius + 26);
          return Math.hypot(mousePos.x - hx, mousePos.y - hy) <= 14;
        });
        const overCollimator = collimators.some(
          (c) => Math.hypot(mousePos.x - c.x, mousePos.y - c.y) <= c.radius + 14
        );
        canvas.style.cursor = overHandle ? 'pointer' : overCollimator ? 'grab' : 'default';
      }
    });

    canvas.addEventListener('mouseleave', () => {
      mousePos.x = -1;
      mousePos.y = -1;
    });
  }

  function initSpace() {
    stars.length = 0;
    for (let i = 0; i < STAR_COUNT; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height * 0.72,
        size: 0.6 + Math.random() * 1.6,
        twinkleOffset: Math.random() * Math.PI * 2,
      });
    }

    particles.length = 0;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.8 + Math.random() * 1.6,
        speedY: -10 - Math.random() * 16,
        speedX: (Math.random() - 0.5) * 8,
        alpha: 0.15 + Math.random() * 0.45,
      });
    }

    channelParticles.length = 0;
    for (let i = 0; i < CHANNEL_PARTICLE_COUNT; i++) {
      channelParticles.push({
        t: Math.random(),
        speed: 0.08 + Math.random() * 0.1,
        lane: i % 5,
        size: 1.5 + Math.random() * 2,
      });
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
    initSpace();
  }

  function update(dt) {
    elapsedTime += dt;

    for (const p of particles) {
      p.x += p.speedX * dt;
      p.y += p.speedY * dt;

      if (p.y < -10) {
        p.y = height + 10;
        p.x = Math.random() * width;
      }
      if (p.x < -10) p.x = width + 10;
      if (p.x > width + 10) p.x = -10;
    }

    if (gameState === 'playing') {
      if (beamSoundCooldown > 0) beamSoundCooldown -= dt;
      if (moveSoundCooldown > 0) moveSoundCooldown -= dt;

      for (const cp of channelParticles) {
        cp.t += cp.speed * dt;
        if (cp.t > 1) cp.t -= 1;
      }

      const pf = getPlayfieldBounds();
      const accel = 1600;
      const damping = 10;
      const maxSpeed = 320;

      for (const c of collimators) {
        if (!c.initialized) {
          c.x = pf.x + pf.w * c.xNorm;
          c.y = pf.y + pf.h * c.yNorm;
          c.initialized = true;
        }

        let inputX = 0;
        let inputY = 0;
        let rotInput = 0;
        if (c.selected) {
          if (keysPressed.has('arrowleft') || keysPressed.has('a')) inputX -= 1;
          if (keysPressed.has('arrowright') || keysPressed.has('d')) inputX += 1;
          if (keysPressed.has('arrowup') || keysPressed.has('w')) inputY -= 1;
          if (keysPressed.has('arrowdown') || keysPressed.has('s')) inputY += 1;
          if (keysPressed.has('q')) rotInput -= 1;
          if (keysPressed.has('e')) rotInput += 1;

          if (inputX !== 0 && inputY !== 0) {
            const inv = 1 / Math.SQRT2;
            inputX *= inv;
            inputY *= inv;
          }
        }

        // Smooth angular rotation (Q / E)
        const rotAccel = 12;
        const rotDamping = 10;
        const maxRotSpeed = 2.6;
        c.angularVel += rotInput * rotAccel * dt;
        if (rotInput === 0) c.angularVel -= c.angularVel * Math.min(1, rotDamping * dt);
        c.angularVel = Math.max(-maxRotSpeed, Math.min(maxRotSpeed, c.angularVel));
        c.angle += c.angularVel * dt;

        // Emit actual particle beam along rotated outlet directions
        c.beamTimer += dt;
        if (c.beamTimer >= 0.045) {
          c.beamTimer = 0;
          if (beamSoundCooldown <= 0) {
            playUiSound(240, 0.04);
            beamSoundCooldown = 0.45;
          }
          const outletAngles = [-c.outletSpread, 0, c.outletSpread];
          for (const oa of outletAngles) {
            const dir = c.angle + oa;
            const speed = 260;
            beamParticles.push({
              x: c.x + Math.cos(dir) * (c.radius + 8),
              y: c.y + Math.sin(dir) * (c.radius + 8),
              vx: Math.cos(dir) * speed,
              vy: Math.sin(dir) * speed,
              life: 0,
              maxLife: 1.4,
              size: 2.2,
            });
          }
        }

        if ((inputX !== 0 || inputY !== 0 || rotInput !== 0) && moveSoundCooldown <= 0) {
          playUiSound(310, 0.03);
          moveSoundCooldown = 0.16;
        }

        c.vx += inputX * accel * dt;
        c.vy += inputY * accel * dt;

        // Smooth damping when no input is held
        if (inputX === 0) c.vx -= c.vx * Math.min(1, damping * dt);
        if (inputY === 0) c.vy -= c.vy * Math.min(1, damping * dt);

        const speed = Math.hypot(c.vx, c.vy);
        if (speed > maxSpeed) {
          c.vx = (c.vx / speed) * maxSpeed;
          c.vy = (c.vy / speed) * maxSpeed;
        }

        c.x += c.vx * dt;
        c.y += c.vy * dt;

        // Clamp within playfield bounds
        const margin = c.radius + 6;
        c.x = Math.max(pf.x + margin, Math.min(pf.x + pf.w - margin, c.x));
        c.y = Math.max(pf.y + margin, Math.min(pf.y + pf.h - margin, c.y));
      }

      // Update target apertures & output chutes
      outputChutes.upper.hitsThisFrame = 0;
      outputChutes.lower.hitsThisFrame = 0;
      const chuteH = pf.h * 0.22;
      const upperY = pf.y + pf.h * 0.16;
      const lowerY = pf.y + pf.h * 0.62;

      for (const fg of floodgates) {
        fg.x = pf.x + pf.w * fg.xNorm;
        fg.y = pf.y + pf.h * fg.yNorm;
        if (fg.hitFlash > 0) fg.hitFlash = Math.max(0, fg.hitFlash - dt * 3);

        fg.timer += dt;
        if (fg.state === 'closed' && fg.timer >= 4.5) {
          fg.state = 'warning_open';
          fg.timer = 0;
        } else if (fg.state === 'warning_open' && fg.timer >= 2.0) {
          fg.state = 'open';
          fg.timer = 0;
          playFloodgateSound(true);
        } else if (fg.state === 'open' && fg.timer >= 4.5) {
          fg.state = 'warning_close';
          fg.timer = 0;
        } else if (fg.state === 'warning_close' && fg.timer >= 2.0) {
          fg.state = 'closed';
          fg.timer = 0;
          playFloodgateSound(false);
        }
      }

      for (const ap of targetApertures) {
        ap.x = pf.x + pf.w * ap.xNorm;
        ap.y = pf.y + pf.h * ap.yNorm;
        ap.hitsThisFrame = 0;
        if (ap.missFlash > 0) ap.missFlash = Math.max(0, ap.missFlash - dt * 2.5);
      }

      // Update emitted beam particles
      for (let i = beamParticles.length - 1; i >= 0; i--) {
        const bp = beamParticles[i];
        bp.x += bp.vx * dt;
        bp.y += bp.vy * dt;
        bp.life += dt;

        // Redirect particle if it enters another collimator's housing
        if (!bp.redirected) {
          for (const c of collimators) {
            if (Math.hypot(bp.x - c.x, bp.y - c.y) <= c.radius) {
              const speed = Math.hypot(bp.vx, bp.vy) || 260;
              bp.vx = Math.cos(c.angle) * speed;
              bp.vy = Math.sin(c.angle) * speed;
              bp.x = c.x + Math.cos(c.angle) * (c.radius + 6);
              bp.y = c.y + Math.sin(c.angle) * (c.radius + 6);
              bp.redirected = true;
              break;
            }
          }
        }

        // Check collision with mechanical floodgate obstacles (only when not open)
        let blocked = false;
        for (const fg of floodgates) {
          if (fg.state === 'open') continue;
          if (
            bp.x >= fg.x - fg.w * 0.5 &&
            bp.x <= fg.x + fg.w * 0.5 &&
            bp.y >= fg.y - fg.h * 0.5 &&
            bp.y <= fg.y + fg.h * 0.5
          ) {
            fg.hitFlash = 1;
            blocked = true;
            break;
          }
        }
        // Check collision with each target aperture
        if (!blocked) {
          for (const ap of targetApertures) {
            const dist = Math.hypot(bp.x - ap.x, bp.y - ap.y);
            if (dist <= ap.radius) {
              if (ap.aligned || dist <= ap.radius * 0.6) {
                // Correctly aligned: particle counts as a hit and passes through
                ap.hitsThisFrame += 1;
              } else {
                // Outer ring hit while unaligned: blocked + unsuccessful feedback
                ap.missFlash = 1;
                blocked = true;
              }
              break;
            }
          }
        }

        // Check output chute entry on the right edge (Level 2+)
        if (currentLevel >= 2 && bp.x >= pf.x + pf.w - 14) {
          if (bp.y >= upperY && bp.y <= upperY + chuteH) {
            outputChutes.upper.hitsThisFrame += 1;
            beamParticles.splice(i, 1);
            continue;
          }
          if (bp.y >= lowerY && bp.y <= lowerY + chuteH) {
            outputChutes.lower.hitsThisFrame += 1;
            beamParticles.splice(i, 1);
            continue;
          }
        }

        if (
          blocked ||
          bp.life >= bp.maxLife ||
          bp.x < pf.x ||
          bp.x > pf.x + pf.w ||
          bp.y < pf.y ||
          bp.y > pf.y + pf.h
        ) {
          beamParticles.splice(i, 1);
        }
      }

      for (const fg of floodgates) {
        fg.x = pf.x + pf.w * fg.xNorm;
        fg.y = pf.y + pf.h * fg.yNorm;
        if (fg.hitFlash > 0) fg.hitFlash = Math.max(0, fg.hitFlash - dt * 3);

        fg.timer += dt;
        if (fg.state === 'closed' && fg.timer >= 4.5) {
          fg.state = 'warning_open';
          fg.timer = 0;
        } else if (fg.state === 'warning_open' && fg.timer >= 2.0) {
          fg.state = 'open';
          fg.timer = 0;
          playFloodgateSound(true);
        } else if (fg.state === 'open' && fg.timer >= 4.5) {
          fg.state = 'warning_close';
          fg.timer = 0;
        } else if (fg.state === 'warning_close' && fg.timer >= 2.0) {
          fg.state = 'closed';
          fg.timer = 0;
          playFloodgateSound(false);
        }
      }

      for (const ap of targetApertures) {
        const wasAligned = ap.aligned;
        if (ap.hitsThisFrame > 0) {
          ap.charge = Math.min(1, ap.charge + dt * 2.5);
        } else {
          ap.charge = Math.max(0, ap.charge - dt * 0.25);
        }
        ap.aligned = ap.charge >= 0.6;
        if (!wasAligned && ap.aligned) {
          playAlignChime();
          spawnAlignBurst(ap.x, ap.y);
        }
      }

      for (let i = fxParticles.length - 1; i >= 0; i--) {
        const fx = fxParticles[i];
        fx.x += fx.vx * dt;
        fx.y += fx.vy * dt;
        fx.life += dt;
        if (fx.life >= fx.maxLife) fxParticles.splice(i, 1);
      }

      if (currentLevel >= 2) {
        outputChutes.upper.flow =
          outputChutes.upper.hitsThisFrame > 0
            ? Math.min(1, outputChutes.upper.flow + dt * 1.2)
            : Math.max(0, outputChutes.upper.flow - dt * 0.15);
        outputChutes.lower.flow =
          outputChutes.lower.hitsThisFrame > 0
            ? Math.min(1, outputChutes.lower.flow + dt * 1.2)
            : Math.max(0, outputChutes.lower.flow - dt * 0.15);
      }

      const aperturesDone = targetApertures.length > 0 && targetApertures.every((ap) => ap.aligned);
      const chutesBalanced =
        currentLevel < 2 ||
        (outputChutes.upper.flow >= outputChutes.upper.minFlow &&
          outputChutes.lower.flow >= outputChutes.lower.minFlow);

      if (aperturesDone && chutesBalanced) {
        if (currentLevel < 2 && unlockedLevel < currentLevel + 1) {
          unlockedLevel = currentLevel + 1;
          refreshLevelButtons();
        }
        const hasNext = currentLevel < 2;
        btnNextLevel.classList.toggle('hidden', !hasNext);
        completeMessage.textContent = hasNext
          ? 'Confluent beam aligned. Aqueduct resonance stabilized.'
          : 'All levels completed! Aqueduct network fully stabilized.';
        playLevelCompleteFanfare();
        setScreen('complete');
        return;
      }

      levelTimer = Math.max(0, levelTimer - dt);
      if (levelTimer <= 0) {
        playUiSound(220, 0.18);
        setScreen('gameover');
        return;
      }

      updateHud();
    }
  }

  function updateHud() {
    hudSupply.textContent = `${collimators.length * 100}%`;
    const chuteAPct = Math.round(outputChutes.upper.flow * 100);
    const chuteBPct = Math.round(outputChutes.lower.flow * 100);
    hudChuteA.textContent = currentLevel >= 2 ? `${chuteAPct}%` : 'N/A';
    hudChuteB.textContent = currentLevel >= 2 ? `${chuteBPct}%` : 'N/A';

    const alignedCount = targetApertures.filter((ap) => ap.aligned).length;
    const totalApertures = targetApertures.length || 1;
    hudAlignment.textContent = `${alignedCount}/${totalApertures}`;
    hudAlignment.className = alignedCount === totalApertures ? 'ok' : '';

    const isBalanced =
      currentLevel < 2 ||
      (outputChutes.upper.flow >= outputChutes.upper.minFlow &&
        outputChutes.lower.flow >= outputChutes.lower.minFlow);
    hudBalance.textContent = currentLevel < 2 ? 'N/A' : isBalanced ? 'BALANCED' : 'UNBALANCED';
    hudBalance.className = currentLevel < 2 ? '' : isBalanced ? 'ok' : 'warn';

    const apertureRatio = alignedCount / totalApertures;
    const balanceRatio =
      currentLevel < 2
        ? 1
        : (Math.min(1, outputChutes.upper.flow / outputChutes.upper.minFlow) +
            Math.min(1, outputChutes.lower.flow / outputChutes.lower.minFlow)) /
          2;
    const progressPct = Math.round(
      (currentLevel < 2 ? apertureRatio : apertureRatio * 0.6 + balanceRatio * 0.4) * 100
    );
    hudProgress.textContent = `${progressPct}%`;
    hudProgress.className = progressPct >= 100 ? 'ok' : '';

    const secs = Math.ceil(levelTimer);
    hudTimer.textContent = `${secs}s`;
    hudTimer.className = secs <= 10 ? 'warn' : '';
  }

  function drawSpaceBackground() {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#02040a');
    bgGrad.addColorStop(0.5, '#071124');
    bgGrad.addColorStop(1, '#040914');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle cosmic nebula glow
    const nebula = ctx.createRadialGradient(
      width * 0.5,
      height * 0.3,
      20,
      width * 0.5,
      height * 0.3,
      Math.max(width, height) * 0.55
    );
    nebula.addColorStop(0, 'rgba(14, 116, 144, 0.18)');
    nebula.addColorStop(0.5, 'rgba(30, 58, 138, 0.08)');
    nebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, width, height);

    // Twinkling stars
    for (const s of stars) {
      const alpha = 0.35 + 0.45 * Math.sin(elapsedTime * 1.6 + s.twinkleOffset);
      ctx.fillStyle = `rgba(210, 240, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBraidedAqueducts() {
    const horizonY = height * 0.66;
    const archWidth = Math.max(140, width / 7);
    const archCount = Math.ceil(width / archWidth) + 1;
    const pillarWidth = 20;

    ctx.save();

    // Aqueduct pillars and arches
    const deckY = horizonY - 110;
    ctx.fillStyle = '#081224';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(0, deckY, width, 16);
    ctx.strokeRect(0, deckY, width, 16);

    for (let i = 0; i < archCount; i++) {
      const x = i * archWidth;
      ctx.fillStyle = '#071020';
      ctx.fillRect(x, deckY + 16, pillarWidth, height - deckY);
      ctx.strokeRect(x, deckY + 16, pillarWidth, height - deckY);

      ctx.beginPath();
      ctx.arc(
        x + archWidth * 0.5 + pillarWidth * 0.5,
        deckY + 68,
        (archWidth - pillarWidth) * 0.45,
        Math.PI,
        0
      );
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.16)';
      ctx.stroke();
    }

    // Braided energy-water streams weaving across the aqueduct
    const braidCenterY = height * 0.78;
    const strands = [
      { color: 'rgba(34, 211, 238, 0.55)', amp: 22, freq: 0.008, phase: 0, speed: 2.0 },
      { color: 'rgba(94, 234, 212, 0.45)', amp: 22, freq: 0.008, phase: (Math.PI * 2) / 3, speed: 2.0 },
      { color: 'rgba(56, 189, 248, 0.40)', amp: 22, freq: 0.008, phase: (Math.PI * 4) / 3, speed: 2.0 },
    ];

    for (const strand of strands) {
      ctx.beginPath();
      for (let x = 0; x <= width; x += 12) {
        const y =
          braidCenterY +
          Math.sin(x * strand.freq - elapsedTime * strand.speed + strand.phase) * strand.amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = strand.color;
      ctx.lineWidth = 3;
      ctx.shadowColor = 'rgba(34, 211, 238, 0.5)';
      ctx.shadowBlur = 10;
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    for (const p of particles) {
      ctx.fillStyle = `rgba(110, 231, 255, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function getPlayfieldBounds() {
    const padX = Math.max(48, width * 0.07);
    const padTop = 74;
    const padBottom = Math.max(36, height * 0.06);
    return {
      x: padX,
      y: padTop,
      w: Math.max(320, width - padX * 2),
      h: Math.max(240, height - padTop - padBottom),
    };
  }

  function getDeltaChannelY(lane, t, pf) {
    const centerY = pf.y + pf.h * 0.5;
    const spread = pf.h * 0.28;
    const laneOffset = ((lane - 2) / 2) * spread;
    // Braided delta wave: channels converge at intake/collector and weave in the middle
    const envelope = Math.sin(t * Math.PI);
    const braid =
      Math.sin(t * Math.PI * 3 + lane * 1.25 - elapsedTime * 1.4) * (pf.h * 0.065) * envelope;
    return centerY + laneOffset * (0.35 + 0.65 * envelope) + braid;
  }

  function drawMechanicalStructures(pf) {
    ctx.save();

    // Subtle orbital ring in the space background
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(width * 0.5, height * 0.5, pf.w * 0.58, pf.h * 0.62, -0.12, 0, Math.PI * 2);
    ctx.stroke();

    // Playfield frame
    ctx.fillStyle = 'rgba(5, 12, 26, 0.68)';
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(pf.x, pf.y, pf.w, pf.h);
    ctx.strokeRect(pf.x, pf.y, pf.w, pf.h);

    // Corner mechanical brackets
    const b = 18;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.5;
    const corners = [
      [pf.x, pf.y, 1, 1],
      [pf.x + pf.w, pf.y, -1, 1],
      [pf.x, pf.y + pf.h, 1, -1],
      [pf.x + pf.w, pf.y + pf.h, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * b, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * b);
      ctx.stroke();
    }

    // Subtle interaction grid inside playfield
    const cols = 10;
    const rows = 6;
    const cellW = pf.w / cols;
    const cellH = pf.h / rows;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < cols; c++) {
      const gx = pf.x + c * cellW;
      ctx.moveTo(gx, pf.y);
      ctx.lineTo(gx, pf.y + pf.h);
    }
    for (let r = 1; r < rows; r++) {
      const gy = pf.y + r * cellH;
      ctx.moveTo(pf.x, gy);
      ctx.lineTo(pf.x + pf.w, gy);
    }
    ctx.stroke();

    // Hover highlight for mouse interaction readiness
    if (
      mousePos.x >= pf.x &&
      mousePos.x <= pf.x + pf.w &&
      mousePos.y >= pf.y &&
      mousePos.y <= pf.y + pf.h
    ) {
      const col = Math.floor((mousePos.x - pf.x) / cellW);
      const row = Math.floor((mousePos.y - pf.y) / cellH);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
      ctx.fillRect(pf.x + col * cellW, pf.y + row * cellH, cellW, cellH);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.strokeRect(pf.x + col * cellW, pf.y + row * cellH, cellW, cellH);
    }

    // Left intake manifold & right collector resonator(s)
    const manifoldW = 24;
    const manifoldH = pf.h * 0.42;
    const manifoldY = pf.y + (pf.h - manifoldH) * 0.5;

    ctx.fillStyle = '#0c1b33';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(pf.x - manifoldW * 0.5, manifoldY, manifoldW, manifoldH);
    ctx.strokeRect(pf.x - manifoldW * 0.5, manifoldY, manifoldW, manifoldH);

    if (currentLevel >= 2) {
      // Two output chutes on the right for Level 2+ with live supply indicators
      const chuteH = pf.h * 0.22;
      const upperY = pf.y + pf.h * 0.16;
      const lowerY = pf.y + pf.h * 0.62;
      const chutes = [
        { y: upperY, data: outputChutes.upper },
        { y: lowerY, data: outputChutes.lower },
      ];

      for (const ch of chutes) {
        const balanced = ch.data.flow >= ch.data.minFlow;
        ctx.fillStyle = '#0c1b33';
        ctx.strokeStyle = balanced ? '#34d399' : 'rgba(56, 189, 248, 0.55)';
        ctx.fillRect(pf.x + pf.w - manifoldW * 0.5, ch.y, manifoldW, chuteH);
        ctx.strokeRect(pf.x + pf.w - manifoldW * 0.5, ch.y, manifoldW, chuteH);

        // Supply fill bar
        const fillH = chuteH * ch.data.flow;
        ctx.fillStyle = balanced ? 'rgba(52, 211, 153, 0.55)' : 'rgba(34, 211, 238, 0.5)';
        ctx.fillRect(pf.x + pf.w - manifoldW * 0.5 + 2, ch.y + chuteH - fillH, manifoldW - 4, fillH);

        // Supply percentage label
        ctx.fillStyle = balanced ? '#34d399' : '#bae6fd';
        ctx.font = '700 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(
          `${ch.data.label}: ${Math.round(ch.data.flow * 100)}%`,
          pf.x + pf.w - manifoldW * 0.5 - 8,
          ch.y + chuteH * 0.5 + 3
        );
      }
    } else {
      ctx.fillRect(pf.x + pf.w - manifoldW * 0.5, manifoldY, manifoldW, manifoldH);
      ctx.strokeRect(pf.x + pf.w - manifoldW * 0.5, manifoldY, manifoldW, manifoldH);
    }

    ctx.restore();
  }

  function drawBraidedDeltaChannels(pf) {
    ctx.save();
    const steps = 64;
    const laneColors = [
      'rgba(14, 165, 233, 0.45)',
      'rgba(34, 211, 238, 0.55)',
      'rgba(94, 234, 212, 0.6)',
      'rgba(34, 211, 238, 0.55)',
      'rgba(56, 189, 248, 0.45)',
    ];

    const laneCount = currentLevel >= 2 ? 7 : 5;
    for (let lane = 0; lane < laneCount; lane++) {
      // Outer channel casing
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = pf.x + t * pf.w;
        const y = getDeltaChannelY(lane - (laneCount - 5) * 0.5, t, pf);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(15, 45, 80, 0.85)';
      ctx.lineWidth = 10;
      ctx.stroke();

      // Glowing water-like stream
      ctx.strokeStyle = laneColors[lane % laneColors.length];
      ctx.lineWidth = 3.5;
      ctx.shadowColor = 'rgba(34, 211, 238, 0.55)';
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Glowing blue & cyan particle pathways flowing through the channels
    for (const cp of channelParticles) {
      const x = pf.x + cp.t * pf.w;
      const y = getDeltaChannelY(cp.lane, cp.t, pf);
      ctx.fillStyle = cp.lane % 2 === 0 ? 'rgba(125, 249, 255, 0.9)' : 'rgba(56, 189, 248, 0.9)';
      ctx.shadowColor = 'rgba(34, 211, 238, 0.85)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(x, y, cp.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawCollimators() {
    ctx.save();
    for (const c of collimators) {
      if (!c.initialized) continue;

      const isHovered =
        mousePos.x >= 0 && Math.hypot(mousePos.x - c.x, mousePos.y - c.y) <= c.radius + 8;

      // Selection ring & rotation handle
      if (c.selected) {
        const pulse = 1 + 0.06 * Math.sin(elapsedTime * 5);
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = 'rgba(34, 211, 238, 0.85)';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(c.x, c.y, (c.radius + 11) * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Rotation handle
        const handleDist = c.radius + 26;
        const hx = c.x + Math.cos(c.angle) * handleDist;
        const hy = c.y + Math.sin(c.angle) * handleDist;
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(c.x + Math.cos(c.angle) * c.radius, c.y + Math.sin(c.angle) * c.radius);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        ctx.fillStyle = '#5eead4';
        ctx.beginPath();
        ctx.arc(hx, hy, 6, 0, Math.PI * 2);
        ctx.fill();

        const deg = Math.round((((c.angle * 180) / Math.PI) % 360 + 360) % 360);
        ctx.font = '600 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`SELECTED · ${deg}°`, c.x, c.y - c.radius - 18);
      } else if (isHovered) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw rotatable mechanical collimator body
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);

      // Inlet funnel (rear)
      ctx.fillStyle = '#0a192f';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-c.radius - 10, -10);
      ctx.lineTo(-c.radius + 4, -6);
      ctx.lineTo(-c.radius + 4, 6);
      ctx.lineTo(-c.radius - 10, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Adjustable outlet channels (front)
      const outletAngles = [-c.outletSpread, 0, c.outletSpread];
      for (const oa of outletAngles) {
        ctx.save();
        ctx.rotate(oa);
        ctx.fillStyle = '#0f294a';
        ctx.strokeStyle = c.selected ? '#5eead4' : '#22d3ee';
        ctx.lineWidth = 1.8;
        ctx.fillRect(c.radius - 6, -4, 14, 8);
        ctx.strokeRect(c.radius - 6, -4, 14, 8);

        // Glowing stream preview from outlet
        const streamGrad = ctx.createLinearGradient(c.radius + 8, 0, c.radius + 70, 0);
        streamGrad.addColorStop(0, 'rgba(34, 211, 238, 0.65)');
        streamGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.strokeStyle = streamGrad;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(c.radius + 8, 0);
        ctx.lineTo(c.radius + 70, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Main cylindrical housing
      ctx.fillStyle = '#0c1e38';
      ctx.strokeStyle = c.selected ? '#5eead4' : '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner lens core
      const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, c.radius * 0.6);
      coreGrad.addColorStop(0, '#e0f2fe');
      coreGrad.addColorStop(0.5, '#22d3ee');
      coreGrad.addColorStop(1, 'rgba(14, 116, 144, 0.2)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, c.radius * 0.58, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }

  function drawBeamParticles() {
    const pf = getPlayfieldBounds();
    ctx.save();
    ctx.beginPath();
    ctx.rect(pf.x, pf.y, pf.w, pf.h);
    ctx.clip();

    for (const bp of beamParticles) {
      const alpha = Math.max(0, 1 - bp.life / bp.maxLife);
      const speed = Math.hypot(bp.vx, bp.vy) || 1;
      const tailX = bp.x - (bp.vx / speed) * 14;
      const tailY = bp.y - (bp.vy / speed) * 14;

      // Glowing blue trail
      const trailGrad = ctx.createLinearGradient(tailX, tailY, bp.x, bp.y);
      trailGrad.addColorStop(0, 'rgba(37, 99, 235, 0)');
      trailGrad.addColorStop(1, `rgba(56, 189, 248, ${alpha * 0.85})`);
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth = bp.size * 1.4;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(bp.x, bp.y);
      ctx.stroke();

      // Glowing blue particle core
      ctx.fillStyle = `rgba(147, 197, 253, ${alpha * 0.95})`;
      ctx.shadowColor = 'rgba(59, 130, 246, 0.95)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, bp.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  function drawTargetApertures() {
    ctx.save();
    for (const ap of targetApertures) {
      const { x, y, radius, charge, aligned, missFlash } = ap;

      // Outer mechanical ring
      ctx.fillStyle = '#071326';
      if (aligned) {
        ctx.strokeStyle = '#34d399';
        ctx.shadowColor = 'rgba(52, 211, 153, 0.85)';
        ctx.shadowBlur = 16;
      } else if (missFlash > 0.1) {
        ctx.strokeStyle = `rgba(248, 113, 113, ${0.5 + missFlash * 0.5})`;
        ctx.shadowColor = 'rgba(248, 113, 113, 0.6)';
        ctx.shadowBlur = 10;
      } else {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.shadowBlur = 0;
      }
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Charge / alignment progress arc
      if (charge > 0.02) {
        ctx.strokeStyle = aligned ? '#34d399' : '#22d3ee';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(x, y, radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
        ctx.stroke();
      }

      // Glowing circular opening
      const openGrad = ctx.createRadialGradient(x, y, 2, x, y, radius * 0.6);
      if (aligned) {
        openGrad.addColorStop(0, 'rgba(167, 243, 208, 0.75)');
        openGrad.addColorStop(1, 'rgba(52, 211, 153, 0.15)');
      } else {
        openGrad.addColorStop(0, 'rgba(125, 211, 252, 0.45)');
        openGrad.addColorStop(1, 'rgba(14, 116, 144, 0.1)');
      }
      ctx.fillStyle = openGrad;
      ctx.beginPath();
      ctx.arc(x, y, radius * 0.6, 0, Math.PI * 2);
      ctx.fill();

      // Status label
      ctx.fillStyle = aligned ? '#34d399' : missFlash > 0.1 ? '#f87171' : '#7dd3fc';
      ctx.font = '700 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(aligned ? 'ALIGNED' : `APERTURE ${ap.id}`, x, y - radius - 12);
    }
    ctx.restore();
  }

  function drawLevel1Guide(pf) {
    if (currentLevel !== 1) return;
    ctx.save();
    const allAligned = targetApertures.length > 0 && targetApertures.every((ap) => ap.aligned);

    // Simple guided instructions bar at the bottom of the playfield
    ctx.fillStyle = 'rgba(6, 15, 32, 0.78)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1;
    const barW = Math.min(pf.w - 32, 680);
    const barH = 34;
    const barX = pf.x + (pf.w - barW) * 0.5;
    const barY = pf.y + pf.h - barH - 12;
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeRect(barX, barY, barW, barH);

    ctx.fillStyle = allAligned ? '#34d399' : '#bae6fd';
    ctx.font = '600 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const guideText = allAligned
      ? 'LEVEL 1 COMPLETE — Beam aligned with Target Aperture!'
      : 'Click collimator to select  |  Move: Drag or WASD / Arrows  |  Rotate: Q / E, Wheel, or Handle';
    ctx.fillText(guideText, pf.x + pf.w * 0.5, barY + barH * 0.5);
    ctx.restore();
  }

  function drawFloodgates() {
    if (floodgates.length === 0) return;
    ctx.save();
    for (const fg of floodgates) {
      const x0 = fg.x - fg.w * 0.5;
      const y0 = fg.y - fg.h * 0.5;
      const isWarning = fg.state === 'warning_open' || fg.state === 'warning_close';
      const isOpen = fg.state === 'open';

      if (isOpen) {
        // Retracted open gate: thin end-caps + dashed pass-through guide
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x0, y0, fg.w, fg.h);
        ctx.setLineDash([]);

        ctx.fillStyle = '#0c1b33';
        ctx.strokeStyle = '#38bdf8';
        ctx.fillRect(x0, y0, fg.w, 8);
        ctx.strokeRect(x0, y0, fg.w, 8);
        ctx.fillRect(x0, y0 + fg.h - 8, fg.w, 8);
        ctx.strokeRect(x0, y0 + fg.h - 8, fg.w, 8);

        ctx.fillStyle = '#7dd3fc';
        ctx.font = '700 9px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('OPEN', fg.x, y0 - 6);
        continue;
      }

      // Metallic gate housing (closed or warning)
      ctx.fillStyle = '#1e1b2e';
      if (isWarning) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 12);
        ctx.strokeStyle = `rgba(251, 146, 60, ${0.5 + 0.5 * pulse})`;
        ctx.shadowColor = 'rgba(251, 146, 60, 0.75)';
        ctx.shadowBlur = 12;
      } else {
        ctx.strokeStyle = fg.hitFlash > 0.1 ? '#f87171' : '#f59e0b';
        if (fg.hitFlash > 0.1) {
          ctx.shadowColor = 'rgba(248, 113, 113, 0.8)';
          ctx.shadowBlur = 12;
        }
      }
      ctx.lineWidth = 2;
      ctx.fillRect(x0, y0, fg.w, fg.h);
      ctx.strokeRect(x0, y0, fg.w, fg.h);
      ctx.shadowBlur = 0;

      // Warning stripes
      ctx.strokeStyle = isWarning ? 'rgba(251, 146, 60, 0.85)' : 'rgba(245, 158, 11, 0.65)';
      ctx.lineWidth = 2;
      for (let sy = y0 + 10; sy < y0 + fg.h - 6; sy += 14) {
        ctx.beginPath();
        ctx.moveTo(x0 + 3, sy);
        ctx.lineTo(x0 + fg.w - 3, sy + 6);
        ctx.stroke();
      }

      // Status label
      ctx.fillStyle = isWarning ? '#fdba74' : fg.hitFlash > 0.1 ? '#fca5a5' : '#fbbf24';
      ctx.font = '700 9px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isWarning ? 'SHIFTING...' : 'BLOCKED', fg.x, y0 - 6);
    }
    ctx.restore();
  }

  function drawGameEnvironment() {
    if (gameState !== 'playing' && gameState !== 'paused') return;
    const pf = getPlayfieldBounds();
    drawMechanicalStructures(pf);
    drawBraidedDeltaChannels(pf);
    drawFloodgates();
    drawTargetApertures();
    drawBeamParticles();
    for (const fx of fxParticles) {
      const alpha = Math.max(0, 1 - fx.life / fx.maxLife);
      ctx.fillStyle = `rgba(52, 211, 153, ${alpha})`;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.size, 0, Math.PI * 2);
      ctx.fill();
    }
    drawCollimators();
    drawLevel1Guide(pf);
  }

  function draw() {
    drawSpaceBackground();
    if (gameState !== 'playing') {
      drawBraidedAqueducts();
    }
    drawParticles();
    drawGameEnvironment();
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(loop);
  }

  function init() {
    bindUI();
    window.addEventListener('resize', resize);
    resize();
    setScreen('menu');
    requestAnimationFrame(loop);
  }

  init();
})();
