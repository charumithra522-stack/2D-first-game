(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const startPanel = document.getElementById("startPanel");
  const resultPanel = document.getElementById("resultPanel");
  const startButton = document.getElementById("startButton");
  const restartButton = document.getElementById("restartButton");

  const BASE_W = 1280;
  const BASE_H = 720;
  const keys = new Set();

  const state = {
    mode: "menu",
    time: 0,
    score: 0,
    readings: 0,
    levelTime: 75,
    targetIndex: 0,
    player: { x: 150, y: 490, vx: 0, aim: -0.15, facing: 1 },
    particles: [],
    ripples: [],
    leaves: [],
    readingsList: []
  };

  const plants = [
    { x: 245, base: 560, h: 315, type: "palma", name: "Palma Magnifica", measured: false },
    { x: 490, base: 560, h: 250, type: "fern", name: "Fern of Records", measured: false },
    { x: 745, base: 560, h: 340, type: "palma", name: "Giant Aralia", measured: false },
    { x: 1010, base: 560, h: 275, type: "fern", name: "Silver Sedge", measured: false }
  ];

  function resize() {
    const shell = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(shell.width * dpr);
    canvas.height = Math.round(shell.height * dpr);
    ctx.setTransform(canvas.width / BASE_W, 0, 0, canvas.height / BASE_H, 0, 0);
  }

  function resetGame() {
    state.mode = "playing";
    state.time = 0;
    state.score = 0;
    state.readings = 0;
    state.levelTime = 75;
    state.targetIndex = 0;
    state.player = { x: 150, y: 490, vx: 0, aim: -0.15, facing: 1 };
    state.particles = [];
    state.ripples = [];
    state.readingsList = [];
    plants.forEach(p => p.measured = false);
    startPanel.classList.add("hidden");
    resultPanel.classList.add("hidden");
  }

  function startGame() { resetGame(); }

  function finishGame() {
    state.mode = "finished";
    const complete = plants.every(p => p.measured);
    document.getElementById("finalScore").textContent = String(state.score);
    document.getElementById("resultTitle").textContent = complete ? "Network Restored" : "Survey Recorded";
    document.getElementById("resultText").textContent = complete
      ? "Every specimen is linked. The conservatory's botanical network is glowing once more."
      : `${state.readings} of ${plants.length} specimens were linked before the field period ended.`;
    resultPanel.classList.remove("hidden");
  }

  function update(dt) {
    state.time += dt;
    if (state.mode !== "playing") return;

    state.levelTime -= dt;
    if (state.levelTime <= 0 || state.readings >= plants.length) {
      finishGame();
      return;
    }

    const p = state.player;
    const direction = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0)
      - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
    p.vx += direction * 900 * dt;
    p.vx *= Math.pow(.002, dt);
    p.x += p.vx * dt;
    p.x = Math.max(75, Math.min(1205, p.x));
    if (direction) p.facing = direction;

    if (keys.has("KeyW") || keys.has("ArrowUp")) p.aim -= 0.7 * dt;
    if (keys.has("KeyS") || keys.has("ArrowDown")) p.aim += 0.7 * dt;
    p.aim = Math.max(-1.25, Math.min(-0.05, p.aim));

    state.particles.forEach(part => { part.life -= dt; part.x += part.vx * dt; part.y += part.vy * dt; part.vy += 40 * dt; });
    state.particles = state.particles.filter(part => part.life > 0);
    state.ripples.forEach(r => r.life -= dt);
    state.ripples = state.ripples.filter(r => r.life > 0);

    state.targetIndex = plants.reduce((best, plant, i) => {
      const old = plants[best];
      return Math.abs(plant.x - p.x) < Math.abs(old.x - p.x) ? i : best;
    }, 0);
  }

  function lockReading() {
    if (state.mode !== "playing") return;
    const plant = plants[state.targetIndex];
    if (plant.measured) return;

    const player = state.player;
    const tipX = player.x + Math.cos(player.aim) * 95;
    const tipY = player.y - 5 + Math.sin(player.aim) * 95;
    const targetX = plant.x;
    const targetY = plant.base - plant.h;
    const distance = Math.hypot(tipX - targetX, tipY - targetY);

    if (distance < 155) {
      plant.measured = true;
      state.readings++;
      const accuracy = Math.max(20, Math.round(100 - distance / 1.55));
      state.score += accuracy;
      state.readingsList.push({ x: targetX, y: targetY, life: 1 });
      state.ripples.push({ x: targetX, y: targetY, life: 1 });
      burst(targetX, targetY, 22);
    } else {
      state.score = Math.max(0, state.score - 5);
      burst(tipX, tipY, 7, "#bcae78");
    }
  }

  function burst(x, y, count, color = "#dfc978") {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 25 + Math.random() * 75;
      state.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .6 + Math.random() * .6, color });
    }
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, 600);
    sky.addColorStop(0, "#a8c7b7");
    sky.addColorStop(.62, "#cad9b9");
    sky.addColorStop(1, "#708a74");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    ctx.fillStyle = "rgba(255,245,198,.18)";
    ctx.beginPath(); ctx.arc(980, 120, 170, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = "rgba(238,241,210,.38)";
    ctx.lineWidth = 5;
    for (let x = 80; x < 1280; x += 230) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 35, 560); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(640, 0); ctx.lineTo(640, 560); ctx.stroke();

    ctx.beginPath(); ctx.moveTo(0, 210); ctx.bezierCurveTo(320, 170, 820, 250, 1280, 190); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 390); ctx.bezierCurveTo(360, 330, 840, 430, 1280, 350); ctx.stroke();

    ctx.fillStyle = "#536d5d";
    ctx.fillRect(0, 560, BASE_W, 160);
    ctx.fillStyle = "#c4bc91";
    ctx.beginPath(); ctx.moveTo(0, 560); ctx.bezierCurveTo(260, 535, 410, 590, 650, 554); ctx.bezierCurveTo(870, 525, 1080, 580, 1280, 548); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();

    ctx.strokeStyle = "rgba(91,108,76,.28)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 30; i++) {
      const x = i * 44 + (i % 3) * 8;
      ctx.beginPath(); ctx.moveTo(x, 720); ctx.quadraticCurveTo(x - 25, 640, x + 10, 572); ctx.stroke();
    }
  }

  function drawLeaf(x, y, scale, rotation, color = "#3f7056") {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rotation); ctx.scale(scale, scale);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(20, -16, 46, -2); ctx.quadraticCurveTo(22, 15, 0, 0); ctx.fill();
    ctx.strokeStyle = "rgba(222,235,178,.55)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(42, -2); ctx.stroke();
    ctx.restore();
  }

  function drawPlant(plant, i) {
    const sway = Math.sin(state.time * .8 + i) * 4;
    ctx.save(); ctx.translate(sway, 0);

    ctx.fillStyle = "#52674a";
    ctx.beginPath(); ctx.moveTo(plant.x - 10, plant.base); ctx.quadraticCurveTo(plant.x - 18, plant.base - plant.h * .65, plant.x, plant.base - plant.h); ctx.quadraticCurveTo(plant.x + 12, plant.base - plant.h * .6, plant.x + 10, plant.base); ctx.fill();

    if (plant.type === "palma") {
      const top = plant.base - plant.h;
      for (let j = 0; j < 9; j++) {
        const angle = -2.7 + j * .68;
        drawLeaf(plant.x, top + Math.sin(j) * 8, .85 + (j % 2) * .15, angle + Math.PI * .5, j % 2 ? "#56805d" : "#3f704f");
      }
    } else {
      for (let j = 0; j < 7; j++) {
        const y = plant.base - 55 - j * 32;
        const side = j % 2 ? 1 : -1;
        drawLeaf(plant.x + side * 6, y, .72, side * .8 + Math.sin(state.time + j) * .03, j % 3 ? "#66865a" : "#7e9564");
        drawLeaf(plant.x - side * 6, y + 18, .58, -side * .75, "#4f7652");
      }
    }

    ctx.fillStyle = "#806d4d";
    ctx.beginPath(); ctx.ellipse(plant.x, plant.base - 8, 43, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#b09d70";
    ctx.beginPath(); ctx.ellipse(plant.x, plant.base - 12, 38, 11, 0, 0, Math.PI * 2); ctx.fill();

    if (state.targetIndex === i && state.mode === "playing") {
      ctx.strokeStyle = plant.measured ? "rgba(226,209,126,.8)" : "rgba(255,247,190,.9)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 7]);
      ctx.beginPath(); ctx.arc(plant.x, plant.base - plant.h, 29 + Math.sin(state.time * 3) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();

    if (plant.measured) {
      ctx.fillStyle = "#f2df99";
      ctx.font = "600 11px DM Sans";
      ctx.textAlign = "center";
      ctx.fillText("✓ RECORDED", plant.x, plant.base - plant.h - 46);
    }
  }

  function drawPlayer() {
    const p = state.player;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.scale(p.facing, 1);

    ctx.fillStyle = "rgba(31,56,45,.18)";
    ctx.beginPath(); ctx.ellipse(0, 72, 38, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d8cfae";
    ctx.beginPath(); ctx.roundRect(-19, 18, 38, 47, 14); ctx.fill();
    ctx.fillStyle = "#385747";
    ctx.fillRect(-21, 47, 42, 18);
    ctx.fillStyle = "#d7a86f";
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e6d6ac";
    ctx.beginPath(); ctx.arc(0, -4, 13, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#3d5749";
    ctx.beginPath(); ctx.arc(-5, 1, 1.5, 0, Math.PI * 2); ctx.fill();

    ctx.restore();

    ctx.save(); ctx.translate(p.x + p.facing * 20, p.y + 25); ctx.rotate(p.aim);
    ctx.strokeStyle = "#a9a27d"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(88, 0); ctx.stroke();
    ctx.fillStyle = "#dfe2c5";
    ctx.beginPath(); ctx.arc(91, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawHUD() {
    if (state.mode !== "playing") return;

    ctx.fillStyle = "rgba(28,60,48,.78)";
    roundedRect(35, 28, 250, 48, 24); ctx.fill();
    ctx.fillStyle = "#e9dfba";
    ctx.font = "600 11px DM Sans";
    ctx.textAlign = "left";
    ctx.fillText("SPECIMENS", 58, 47);
    ctx.fillText(`${state.readings} / ${plants.length}`, 58, 65);

    ctx.fillStyle = "rgba(28,60,48,.78)";
    roundedRect(995, 28, 250, 48, 24); ctx.fill();
    ctx.fillStyle = "#e9dfba";
    ctx.textAlign = "right";
    ctx.fillText("FIELD PERIOD", 1222, 47);
    ctx.fillText(`${Math.ceil(state.levelTime)} SEC`, 1222, 65);

    const plant = plants[state.targetIndex];
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(244,237,218,.92)";
    roundedRect(472, 640, 336, 54, 27); ctx.fill();
    ctx.fillStyle = "#496657";
    ctx.font = "600 12px DM Sans";
    ctx.fillText(plant.name.toUpperCase(), 640, 663);
    ctx.fillStyle = plant.measured ? "#7b966e" : "#9b9168";
    ctx.font = "500 10px DM Sans";
    ctx.fillText(plant.measured ? "READING VERIFIED" : "ALIGN LASER WITH CROWN", 640, 681);

    ctx.fillStyle = "#f1d77f";
    ctx.font = "700 13px DM Sans";
    ctx.textAlign = "left";
    ctx.fillText(`SURVEY ${state.score}`, 48, 680);
  }

  function drawEffects() {
    state.ripples.forEach(r => {
      ctx.strokeStyle = `rgba(242,220,137,${r.life * .8})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(r.x, r.y, (1 - r.life) * 70 + 12, 0, Math.PI * 2); ctx.stroke();
    });
    state.particles.forEach(part => {
      ctx.globalAlpha = Math.min(1, part.life * 2);
      ctx.fillStyle = part.color;
      ctx.beginPath(); ctx.arc(part.x, part.y, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    });
  }

  function draw() {
    ctx.clearRect(0, 0, BASE_W, BASE_H);
    drawBackground();
    plants.forEach(drawPlant);
    drawPlayer();
    drawEffects();
    drawHUD();

    if (state.mode === "finished") {
      ctx.fillStyle = "rgba(20,48,39,.12)";
      ctx.fillRect(0, 0, BASE_W, BASE_H);
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, .033);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  window.addEventListener("keydown", event => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
    keys.add(event.code);
    if (event.code === "Space" && !event.repeat) lockReading();
  });
  window.addEventListener("keyup", event => keys.delete(event.code));
  window.addEventListener("resize", resize);
  startButton.addEventListener("click", startGame);
  restartButton.addEventListener("click", startGame);

  canvas.addEventListener("pointermove", event => {
    if (state.mode !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * BASE_W;
    const y = (event.clientY - rect.top) / rect.height * BASE_H;
    state.player.aim = Math.max(-1.25, Math.min(-0.05, Math.atan2(y - (state.player.y - 5), x - state.player.x)));
  });
  canvas.addEventListener("pointerdown", lockReading);

  resize();
  requestAnimationFrame(loop);
})();
