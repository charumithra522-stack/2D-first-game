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
    sky.addColorStop(0, "#9ebdac");
    sky.addColorStop(.58, "#ccdabe");
    sky.addColorStop(1, "#789379");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    const sun = ctx.createRadialGradient(930, 112, 10, 930, 112, 210);
    sun.addColorStop(0, "rgba(255,244,184,.72)");
    sun.addColorStop(.45, "rgba(255,244,190,.25)");
    sun.addColorStop(1, "rgba(255,244,190,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(700, 0, 460, 330);

    ctx.save();
    ctx.strokeStyle = "rgba(229,241,218,.58)";
    ctx.fillStyle = "rgba(207,232,215,.07)";
    ctx.lineWidth = 4;
    for (let x = 48; x < BASE_W; x += 194) {
      ctx.beginPath(); ctx.moveTo(x, 42); ctx.lineTo(x - 24, 558); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 2, 54); ctx.lineTo(x - 18, 520); ctx.lineTo(x + 150, 520); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, 210); ctx.bezierCurveTo(320, 165, 820, 248, 1280, 188); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 388); ctx.bezierCurveTo(330, 330, 830, 424, 1280, 348); ctx.stroke();

    ctx.strokeStyle = "rgba(222,233,205,.72)";
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-30, 92); ctx.quadraticCurveTo(180, -20, 395, 68); ctx.quadraticCurveTo(640, 156, 885, 68); ctx.quadraticCurveTo(1080, -18, 1310, 92); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(395, 68); ctx.lineTo(395, 558); ctx.moveTo(885, 68); ctx.lineTo(885, 558); ctx.stroke();

    ctx.fillStyle = "rgba(255,255,220,.12)";
    ctx.beginPath(); ctx.moveTo(112, 0); ctx.lineTo(350, 0); ctx.lineTo(228, 558); ctx.lineTo(78, 558); ctx.closePath(); ctx.fill();
    ctx.restore();

    for (let x = 145; x < 1200; x += 190) {
      ctx.fillStyle = "rgba(88,126,103,.24)";
      ctx.fillRect(x - 24, 272, 2, 286);
      ctx.fillStyle = "#b9a873";
      ctx.beginPath(); ctx.arc(x - 24, 318, 4, 0, Math.PI * 2); ctx.arc(x - 24, 438, 4, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = "#536d5d";
    ctx.fillRect(0, 556, BASE_W, 164);
    const floor = ctx.createLinearGradient(0, 550, 0, 720);
    floor.addColorStop(0, "#c5bd94");
    floor.addColorStop(.12, "#a9a778");
    floor.addColorStop(1, "#7f8562");
    ctx.fillStyle = floor;
    ctx.beginPath(); ctx.moveTo(0, 560); ctx.quadraticCurveTo(300, 530, 640, 558); ctx.quadraticCurveTo(940, 530, 1280, 558); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();

    ctx.strokeStyle = "rgba(73,91,68,.28)";
    ctx.lineWidth = 2;
    for (let i = -1; i < 12; i++) {
      ctx.beginPath(); ctx.moveTo(i * 120, 720); ctx.lineTo(640 + (i - 5) * 62, 558); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(0, 610); ctx.bezierCurveTo(350, 585, 870, 640, 1280, 596); ctx.stroke();

    ctx.strokeStyle = "rgba(235,241,216,.48)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 548); ctx.lineTo(1280, 548); ctx.stroke();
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

  function drawMeasurementShaft(x, baseY, height) {
    ctx.save();
    ctx.shadowColor = "rgba(219,205,139,.28)";
    ctx.shadowBlur = 12;
    ctx.strokeStyle = "rgba(223,215,168,.34)";
    ctx.fillStyle = "rgba(235,228,183,.08)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x, baseY - height); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillRect(x - 18, baseY - height - 8, 36, 12);
    ctx.strokeRect(x - 18, baseY - height - 8, 36, 12);
    ctx.restore();

    ctx.fillStyle = "rgba(55,87,69,.72)";
    ctx.font = "600 9px DM Sans";
    ctx.textAlign = "center";
    for (let y = baseY - 25; y > baseY - height; y -= 38) {
      ctx.fillRect(x - 8, y, 16, 1);
    }
  }

  function drawVines() {
    ctx.save();
    ctx.strokeStyle = "#557454";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(18, 105); ctx.bezierCurveTo(85, 170, 42, 260, 112, 330); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1262, 116); ctx.bezierCurveTo(1190, 190, 1228, 280, 1160, 348); ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const y = 145 + i * 26;
      drawLeaf(42 + (i % 3) * 11, y, .42, i % 2 ? .9 : -2.2, i % 2 ? "#66845d" : "#496e51");
      const rx = 1238 - (i % 3) * 10;
      drawLeaf(rx, y + 8, .42, i % 2 ? -2.2 : .9, i % 2 ? "#496e51" : "#66845d");
    }
    ctx.restore();
  }

  function drawFlower(x, y, size, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(state.time + x) * .08);
    ctx.fillStyle = "#4e7453";
    ctx.fillRect(-1, 8, 2, 48);
    ctx.fillStyle = color;
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 2 / 5;
      ctx.beginPath(); ctx.ellipse(Math.cos(angle) * size, Math.sin(angle) * size, size * .55, size, angle, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#dfca75";
    ctx.beginPath(); ctx.arc(0, 0, size * .38, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawScientificEquipment() {
    ctx.save();
    ctx.shadowColor = "rgba(34,64,51,.22)";
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#b2ab82";
    roundedRect(1090, 492, 118, 70, 5); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#6d8064";
    ctx.fillRect(1103, 505, 92, 44);
    ctx.fillStyle = "#d7e0b7";
    ctx.fillRect(1112, 514, 74, 26);
    ctx.fillStyle = "#4b6755";
    ctx.font = "700 10px DM Sans";
    ctx.textAlign = "center";
    ctx.fillText("HYP/ 04", 1149, 531);

    ctx.strokeStyle = "#907d58";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(115, 548); ctx.lineTo(115, 500); ctx.lineTo(170, 500); ctx.stroke();
    ctx.fillStyle = "rgba(218,229,203,.68)";
    ctx.beginPath(); ctx.ellipse(145, 496, 28, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, BASE_W, BASE_H);
    drawBackground();
    drawVines();
    plants.forEach((plant, i) => {
      drawMeasurementShaft(plant.x, plant.base - 10, plant.h);
      drawPlant(plant, i);
    });
    drawFlower(340, 508, 9, "#c6b38a");
    drawFlower(675, 520, 8, "#cf9aa1");
    drawFlower(925, 505, 10, "#d6bd82");
    drawFlower(64, 512, 7, "#b9a7d0");
    drawScientificEquipment();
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
