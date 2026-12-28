(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // UI elements
  const mainMenu = document.getElementById('main-menu');
  const instructionsScreen = document.getElementById('instructions-screen');
  const levelScreen = document.getElementById('level-screen');
  const gameHud = document.getElementById('game-hud');
  const hudLevelLabel = document.getElementById('hud-level-label');

  const btnPlay = document.getElementById('btn-play');
  const btnLevels = document.getElementById('btn-levels');
  const btnInstructions = document.getElementById('btn-instructions');
  const btnSound = document.getElementById('btn-sound');
  const btnInstructionsBack = document.getElementById('btn-instructions-back');
  const btnLevelsBack = document.getElementById('btn-levels-back');
  const btnHudMenu = document.getElementById('btn-hud-menu');
  const levelButtons = document.querySelectorAll('.level-btn');

  let width = 0;
  let height = 0;
  let lastTime = 0;
  let elapsedTime = 0;

  let soundEnabled = true;
  let gameState = 'menu'; // 'menu' | 'instructions' | 'levels' | 'playing'
  let currentLevel = 1;

  const stars = [];
  const particles = [];
  const STAR_COUNT = 120;
  const PARTICLE_COUNT = 45;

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

  function setScreen(state) {
    gameState = state;
    mainMenu.classList.toggle('hidden', state !== 'menu');
    instructionsScreen.classList.toggle('hidden', state !== 'instructions');
    levelScreen.classList.toggle('hidden', state !== 'levels');
    gameHud.classList.toggle('hidden', state !== 'playing');
  }

  function startLevel(levelNumber) {
    currentLevel = levelNumber;
    hudLevelLabel.textContent = `LEVEL ${currentLevel}`;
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

    levelButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const lvl = Number(btn.dataset.level) || 1;
        playUiSound(640, 0.08);
        startLevel(lvl);
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && gameState !== 'menu') {
        playUiSound(440, 0.06);
        setScreen('menu');
      }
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

  function drawPlayingPlaceholder() {
    if (gameState !== 'playing') return;
    ctx.save();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.75)';
    ctx.font = '600 18px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Level ${currentLevel} — Ready for Collimator Gameplay`, width / 2, height / 2);
    ctx.restore();
  }

  function draw() {
    drawSpaceBackground();
    drawBraidedAqueducts();
    drawParticles();
    drawPlayingPlaceholder();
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
