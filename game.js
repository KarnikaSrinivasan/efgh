(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  let width = 0;
  let height = 0;
  let lastTime = 0;
  let elapsedTime = 0;

  const particles = [];
  const PARTICLE_COUNT = 55;

  function initParticles() {
    particles.length = 0;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.8 + Math.random() * 1.8,
        speedY: -8 - Math.random() * 16,
        speedX: (Math.random() - 0.5) * 6,
        alpha: 0.15 + Math.random() * 0.45,
      });
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
    if (particles.length === 0) {
      initParticles();
    }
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

  function drawBackground() {
    // Deep space / subterranean aqueduct gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#04070f');
    bgGrad.addColorStop(0.55, '#081121');
    bgGrad.addColorStop(1, '#050b16');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle tech grid
    const gridSize = 64;
    ctx.strokeStyle = 'rgba(32, 110, 150, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  function drawAqueducts() {
    const horizonY = height * 0.62;
    const archWidth = Math.max(140, width / 7);
    const archCount = Math.ceil(width / archWidth) + 1;
    const pillarWidth = 22;

    // Distant aqueduct tier
    ctx.save();
    ctx.fillStyle = '#091326';
    ctx.strokeStyle = 'rgba(40, 160, 200, 0.16)';
    ctx.lineWidth = 1.5;

    const topDeckY = horizonY - 120;
    ctx.fillRect(0, topDeckY, width, 16);
    ctx.strokeRect(0, topDeckY, width, 16);

    for (let i = 0; i < archCount; i++) {
      const x = i * archWidth;
      // Pillar
      ctx.fillStyle = '#08101f';
      ctx.fillRect(x, topDeckY + 16, pillarWidth, height - topDeckY);
      ctx.strokeRect(x, topDeckY + 16, pillarWidth, height - topDeckY);

      // Archway cutout accent
      ctx.beginPath();
      ctx.arc(
        x + archWidth * 0.5 + pillarWidth * 0.5,
        topDeckY + 68,
        (archWidth - pillarWidth) * 0.45,
        Math.PI,
        0
      );
      ctx.strokeStyle = 'rgba(45, 195, 225, 0.14)';
      ctx.stroke();
    }

    // Glowing energy-water channel along the aqueduct deck
    const pulse = 0.55 + 0.25 * Math.sin(elapsedTime * 1.8);
    const channelGrad = ctx.createLinearGradient(0, topDeckY + 4, 0, topDeckY + 12);
    channelGrad.addColorStop(0, `rgba(0, 230, 255, ${0.15 * pulse})`);
    channelGrad.addColorStop(0.5, `rgba(0, 230, 255, ${0.55 * pulse})`);
    channelGrad.addColorStop(1, `rgba(0, 160, 220, ${0.15 * pulse})`);
    ctx.fillStyle = channelGrad;
    ctx.fillRect(0, topDeckY + 5, width, 6);

    // Lower foreground conduit
    const lowerY = height * 0.84;
    ctx.fillStyle = '#060c18';
    ctx.fillRect(0, lowerY, width, height - lowerY);
    ctx.strokeStyle = 'rgba(0, 210, 240, 0.22)';
    ctx.beginPath();
    ctx.moveTo(0, lowerY);
    ctx.lineTo(width, lowerY);
    ctx.stroke();

    // Subtle flowing light nodes along the lower conduit
    const nodeSpacing = 180;
    const offset = (elapsedTime * 45) % nodeSpacing;
    for (let x = -nodeSpacing + offset; x < width + nodeSpacing; x += nodeSpacing) {
      const nodeGrad = ctx.createRadialGradient(x, lowerY, 0, x, lowerY, 26);
      nodeGrad.addColorStop(0, 'rgba(60, 235, 255, 0.45)');
      nodeGrad.addColorStop(1, 'rgba(60, 235, 255, 0)');
      ctx.fillStyle = nodeGrad;
      ctx.beginPath();
      ctx.arc(x, lowerY, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    for (const p of particles) {
      ctx.fillStyle = `rgba(110, 225, 255, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw() {
    drawBackground();
    drawAqueducts();
    drawParticles();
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
    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(loop);
  }

  init();
})();
