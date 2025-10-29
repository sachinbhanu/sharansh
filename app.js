// app.js - complete playable Flappy style game with keyboard UP/DOWN controls
(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });

  const startOverlay = document.getElementById('startOverlay');
  const startBtn = document.getElementById('startBtn');
  const scoreEl = document.getElementById('score');
  const highScoreEl = document.getElementById('highScore');

  const birdVideo = document.getElementById('birdVideo');
  const bgTrack = document.getElementById('bgTrack');
  const sfxEnd = [document.getElementById('sfxEnd1'), document.getElementById('sfxEnd2')];
  const sfxMid = [document.getElementById('sfxMid1'), document.getElementById('sfxMid2'), document.getElementById('sfxMid3')];

  const pipeImages = [];
  for (let i = 1; i <= 10; i++) {
    const img = new Image();
    img.src = `assets/${i}.png`;
    pipeImages.push(img);
  }

  let W = 800, H = 600;
  let lastTime = 0;
  let running = false;
  let score = 0;
  let highScore = parseInt(localStorage.getItem('flaphy_high') || '0', 10);

  highScoreEl.textContent = `High: ${highScore}`;

  const bird = {
    x: 140,
    y: 200,
    w: 70,
    h: 50,
    vy: 0,
    gravity: 1200,
    flapImpulse: -380,
    diveImpulse: 380, // NEW: dive impulse
    rotation: 0
  };

  const pipes = [];
  const pipeSpawnInterval = 1500;
  let pipeTimer = 0;
  const pipeSpeed = 240;
  const pipeWidth = 120;
  const gapMin = 160;
  const gapMax = 220;
  let bgOffset = 0;

  function playRandom(arr) {
    if (!arr || arr.length === 0) return;
    const i = Math.floor(Math.random() * arr.length);
    const audio = arr[i];
    try { audio.currentTime = 0; audio.play(); } catch {}
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function flap() {
    if (!running) return;
    bird.vy = bird.flapImpulse;
  }

  // NEW: dive function
  function dive() {
    if (!running) return;
    bird.vy += bird.diveImpulse * 0.3; // apply short downward push
  }

  function startGame() {
    running = true;
    score = 0;
    pipeTimer = 0;
    pipes.length = 0;
    bird.y = H / 2;
    bird.vy = 0;
    bgOffset = 0;
    scoreEl.textContent = `Score: ${score}`;
    startOverlay.style.display = 'none';

    const elem = document.documentElement;
    if (elem.requestFullscreen) elem.requestFullscreen().catch(()=>{});
    else if (elem.webkitRequestFullscreen) elem.webkitRequestFullscreen();

    birdVideo.currentTime = 0;
    birdVideo.play().catch(()=>{});
    try { bgTrack.currentTime = 0; bgTrack.play(); } catch {}

    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function endGame() {
    if (!running) return;
    running = false;
    try { bgTrack.pause(); } catch {}
    playRandom(sfxEnd);

    if (score > highScore) {
      highScore = score;
      localStorage.setItem('flaphy_high', String(highScore));
    }
    highScoreEl.textContent = `High: ${highScore}`;

    setTimeout(() => {
      startOverlay.style.display = 'block';
      startOverlay.querySelector('h1').textContent = 'Game Over';
      startOverlay.querySelector('p').textContent = `Your score: ${score}`;
      startBtn.textContent = 'Play Again';
    }, 400);
  }

  function spawnPipe() {
    const gap = gapMin + Math.random() * (gapMax - gapMin);
    const gapY = 100 + Math.random() * (H - 200 - gap);
    const img = pipeImages[Math.floor(Math.random() * pipeImages.length)];
    pipes.push({ x: W + 40, width: pipeWidth, gapY, gap, img, passed: false });
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function checkCollisions() {
    const bx = bird.x - bird.w * 0.45;
    const by = bird.y - bird.h * 0.45;
    const bw = bird.w * 0.9;
    const bh = bird.h * 0.9;
    if (by < 0 || by + bh > H) return true;
    for (const p of pipes) {
      if (rectsOverlap(bx, by, bw, bh, p.x, 0, p.width, p.gapY)) return true;
      const bottomY = p.gapY + p.gap;
      if (rectsOverlap(bx, by, bw, bh, p.x, bottomY, p.width, H - bottomY)) return true;
    }
    return false;
  }

  function loop(ts) {
    const dt = Math.min(40, ts - lastTime) / 1000;
    lastTime = ts;

    if (running) {
      bird.vy += bird.gravity * dt;
      bird.y += bird.vy * dt;
      bird.rotation = Math.max(-0.6, Math.min(1.2, bird.vy / 800));

      pipeTimer += dt * 1000;
      if (pipeTimer >= pipeSpawnInterval) {
        pipeTimer = 0;
        spawnPipe();
      }

      for (let i = pipes.length - 1; i >= 0; i--) {
        const p = pipes[i];
        p.x -= pipeSpeed * dt;

        if (!p.passed && p.x + p.width < bird.x) {
          p.passed = true;
          score++;
          scoreEl.textContent = `Score: ${score}`;
          playRandom(sfxMid);
        }
        if (p.x + p.width < -100) pipes.splice(i, 1);
      }

      bgOffset -= pipeSpeed * dt * 0.3;
      if (bgOffset < -W) bgOffset += W;

      if (checkCollisions()) endGame();
    }

    draw();
    if (running) requestAnimationFrame(loop);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    drawHills();

    for (const p of pipes) {
      if (p.img.complete && p.img.naturalWidth) {
        const topH = p.gapY;
        ctx.drawImage(p.img, p.x, 0, p.width, topH);
        const bottomY = p.gapY + p.gap;
        ctx.drawImage(p.img, p.x, bottomY, p.width, H - bottomY);
      } else {
        ctx.fillStyle = '#2e8b57';
        ctx.fillRect(p.x, 0, p.width, p.gapY);
        ctx.fillRect(p.x, p.gapY + p.gap, p.width, H - (p.gapY + p.gap));
      }
    }

    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(bird.rotation);
    try {
      ctx.drawImage(birdVideo, -bird.w / 2, -bird.h / 2, bird.w, bird.h);
    } catch {
      ctx.fillStyle = 'orange';
      ctx.fillRect(-bird.w / 2, -bird.h / 2, bird.w, bird.h);
    }
    ctx.restore();

    if (!running) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawHills() {
    ctx.fillStyle = '#7fb3d5';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.75);
    for (let x = 0; x <= W; x++) {
      const y = H * 0.75 + Math.sin((x + bgOffset * 0.2) * 0.004) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#66a0c8';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.85);
    for (let x = 0; x <= W; x++) {
      const y = H * 0.85 + Math.sin((x + bgOffset * 0.5) * 0.006) * 28;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  // ✅ Controls
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (!running) startGame();
      else flap();
    }
    if (e.code === 'ArrowDown') {
      e.preventDefault();
      if (running) dive();
    }
  });

  window.addEventListener('mousedown', () => { if (!running) startGame(); else flap(); });
  window.addEventListener('touchstart', (e) => { e.preventDefault(); if (!running) startGame(); else flap(); }, { passive: false });
  startBtn.addEventListener('click', startGame);

  function idleDraw() { draw(); requestAnimationFrame(idleDraw); }
  idleDraw();

  birdVideo.loop = true;
  birdVideo.muted = true;
  birdVideo.addEventListener('ended', () => { try { birdVideo.play(); } catch {} });
})();
