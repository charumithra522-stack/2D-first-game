(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const startPanel = document.getElementById("startPanel");
  const resultPanel = document.getElementById("resultPanel");
  const startButton = document.getElementById("startButton");
  const restartButton = document.getElementById("restartButton");
  const gameControls = document.getElementById("gameControls");
  const pauseButton = document.getElementById("pauseButton");
  const resumeButton = document.getElementById("resumeButton");
  const hudRestartButton = document.getElementById("hudRestartButton");
  const soundButton = document.getElementById("soundButton");
  const soundIcon = document.getElementById("soundIcon");
  const volumeSlider = document.getElementById("volumeSlider");
  const missionHud = document.getElementById("missionHud");
  const missionList = document.getElementById("missionList");
  const missionHudStatus = document.getElementById("missionHudStatus");
  const levelSelect = document.getElementById("levelSelect");
  const totalScoreDisplay = document.getElementById("totalScoreDisplay");
  const achievementCount = document.getElementById("achievementCount");
  const achievementList = document.getElementById("achievementList");
  const achievementToast = document.getElementById("achievementToast");
  const achievementToastTitle = document.getElementById("achievementToastTitle");

  const STORAGE_KEY = "botanicalHypsometerProgress_v1";
  const defaultProgress = {
    lifetimeScore: 0,
    unlockedLevels: [1],
    completedLevels: [],
    achievements: {},
    successfulMeasurements: 0,
    settings: { soundEnabled: true, volume: 0.7 },
    highScores: {}
  };
  let progress;

  const BASE_W = 1280;
  const BASE_H = 720;
  const keys = new Set();

  const CONTAMINATION_INTERVAL = 18;
  const CONTAMINATION_DURATION = 6;
  const CHALLENGE_DURATION = 150;
  const CHALLENGE_WARNING_SECONDS = 20;
  const CONTAMINATION_PATTERNS = [
    { id: "drift", name: "Spore Drift", density: 54, speed: 1.0, duration: 5, interval: 20, direction: 1, color: "rgba(128,42,48,.035)" },
    { id: "pulse", name: "Pressure Pulse", density: 66, speed: 1.18, duration: 6, interval: 18, direction: -1, color: "rgba(138,55,70,.055)" },
    { id: "crosswind", name: "Crosswind Surge", density: 78, speed: 1.32, duration: 5, interval: 16, direction: 1, color: "rgba(112,69,78,.065)" },
    { id: "downburst", name: "Vertical Downburst", density: 72, speed: 1.42, duration: 4, interval: 15, direction: -1, color: "rgba(151,66,55,.06)" }
  ];

  const NODE_COLLISION_RADIUS = 34;
  const NODE_VERTICAL_CLEARANCE = 68;
  const NODE_SPRITE_RADIUS = 48;
  const CANVAS_SAFE_X = { left: 0, right: BASE_W };

  let audioContext = null;
  let masterGain = null;

  const state = {
    mode: "menu",
    activeLevel: 1,
    time: 0,
    score: 0,
    readings: 0,
    levelTime: 75,
    targetIndex: 0,
    selectedIndex: null,
    movingIndex: null,
    referenceIndex: null,
    lastMeasurement: null,
    measurementConfirmation: null,
    measurementConfirmationTimer: 0,
    actionFeedback: null,
    actionFeedbackTimer: 0,
    collisionWarning: null,
    warningTimer: 0,
    contaminationActive: false,
    contaminationCycle: 0,
    contaminationTimer: CONTAMINATION_PATTERNS[0].interval,
    contaminationWarningTimer: 5,
    contaminationPattern: null,
    contaminationAlertPlayed: false,
    sporeDensity: 54,
    environmentalSpeed: 1,
    sporesActive: true,
    movementCount: 0,
    collisionErrors: 0,
    failedObjectives: 0,
    objectiveScore: 0,
    objectivesLocked: 0,
    contaminationAttempts: 0,
    challengeBonusAwarded: false,
    missions: [],
    currentMissionIndex: 0,
    postContaminationReadings: 0,
    contaminationRecoveryDeadline: 0,
    contaminationCompletedCycles: 0,
    scorePulse: 0,
    scoreFeedback: [],
    soundEnabled: true,
    volume: 0.7,
    player: { x: 150, y: 490, vx: 0, aim: -0.15, facing: 1 },
    particles: [],
    spores: [],
    ripples: [],
    leaves: [],
    readingsList: [],
    placementEffects: [],
    movementTrails: [],
    blockedMovementPreview: null,
    puzzleSeed: null,
    puzzleSignature: null,
    puzzleHistory: []
  };

  const plants = [
    { id: "SPR-01", x: 150, base: 560, h: 285, type: "fern", name: "Dusky Spore Fern", charge: 86, polarity: "positive", measured: false, railId: null, elevation: null, targetRail: "A", targetElevation: 24, permittedRailIds: ["A", "B"], moveProgress: 1 },
    { id: "SPR-02", x: 300, base: 560, h: 350, type: "palma", name: "Amber Crown", charge: 71, polarity: "negative", measured: false, railId: null, elevation: null, targetRail: "B", targetElevation: 17, permittedRailIds: ["A", "B", "C"], moveProgress: 1 },
    { id: "SPR-03", x: 510, base: 560, h: 245, type: "fern", name: "Glasshouse Moss", charge: 93, polarity: "positive", measured: false, railId: null, elevation: null, targetRail: "C", targetElevation: 28, permittedRailIds: ["B", "C", "D"], moveProgress: 1 },
    { id: "SPR-04", x: 690, base: 560, h: 325, type: "palma", name: "Violet Calyx", charge: 66, polarity: "negative", measured: false, railId: null, elevation: null, targetRail: "D", targetElevation: 12, permittedRailIds: ["C", "D", "E"], moveProgress: 1 },
    { id: "SPR-05", x: 870, base: 560, h: 210, type: "fern", name: "Copper Bracken", charge: 78, polarity: "positive", measured: false, railId: null, elevation: null, targetRail: "D", targetElevation: 26, permittedRailIds: ["B", "C", "D"], moveProgress: 1 },
    { id: "SPR-06", x: 1050, base: 560, h: 380, type: "palma", name: "Thorn Star", charge: 89, polarity: "negative", measured: false, railId: null, elevation: null, targetRail: "E", targetElevation: 9, permittedRailIds: ["D", "E"], moveProgress: 1 },
    { id: "SPR-07", x: 1180, base: 560, h: 290, type: "fern", name: "Night Bloom", charge: 74, polarity: "positive", measured: false, railId: null, elevation: null, targetRail: "E", targetElevation: 20, permittedRailIds: ["D", "E"], moveProgress: 1 },
    { id: "SPR-08", x: 210, base: 560, h: 270, type: "palma", name: "Prism Orchid", charge: 82, polarity: "negative", measured: false, railId: null, elevation: null, targetRail: "A", targetElevation: 18, permittedRailIds: ["A", "B", "C"], moveProgress: 1 },
    { id: "SPR-09", x: 780, base: 560, h: 305, type: "fern", name: "Cinder Frond", charge: 95, polarity: "positive", measured: false, railId: null, elevation: null, targetRail: "C", targetElevation: 14, permittedRailIds: ["B", "C", "D"], moveProgress: 1 },
    { id: "SPR-10", x: 1120, base: 560, h: 225, type: "palma", name: "Crown of Glass", charge: 69, polarity: "negative", measured: false, railId: null, elevation: null, targetRail: "E", targetElevation: 24, permittedRailIds: ["C", "D", "E"], moveProgress: 1 }
  ];

  const measurementRails = [
    { id: "A", shaftId: "Shaft A-1", x: 115, leftBound: 99, rightBound: 131, top: 205, bottom: 550, minElevation: 0, maxElevation: 30, scaleInterval: 1, majorInterval: 5, connectedTo: ["B"] },
    { id: "B", shaftId: "Shaft B-2", x: 365, leftBound: 349, rightBound: 381, top: 205, bottom: 550, minElevation: 0, maxElevation: 30, scaleInterval: 1, majorInterval: 5, connectedTo: ["A", "C"] },
    { id: "C", shaftId: "Shaft C-3", x: 615, leftBound: 599, rightBound: 631, top: 205, bottom: 550, minElevation: 0, maxElevation: 30, scaleInterval: 1, majorInterval: 5, connectedTo: ["B", "D"] },
    { id: "D", shaftId: "Shaft D-4", x: 865, leftBound: 849, rightBound: 881, top: 205, bottom: 550, minElevation: 0, maxElevation: 30, scaleInterval: 1, majorInterval: 5, connectedTo: ["C", "E"] },
    { id: "E", shaftId: "Shaft E-5", x: 1115, leftBound: 1099, rightBound: 1131, top: 205, bottom: 550, minElevation: 0, maxElevation: 30, scaleInterval: 1, majorInterval: 5, connectedTo: ["D"] }
  ];

  function canvasYToElevation(y, rail) {
    const clampedY = Math.max(rail.top, Math.min(rail.bottom, y));
    const ratio = (rail.bottom - clampedY) / (rail.bottom - rail.top);
    return rail.minElevation + ratio * (rail.maxElevation - rail.minElevation);
  }

  function elevationToCanvasY(elevation, rail) {
    const clampedElevation = Math.max(rail.minElevation, Math.min(rail.maxElevation, elevation));
    const ratio = (clampedElevation - rail.minElevation) / (rail.maxElevation - rail.minElevation);
    return rail.bottom - ratio * (rail.bottom - rail.top);
  }

  function resize() {
    const shell = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(shell.width * dpr);
    canvas.height = Math.round(shell.height * dpr);
    ctx.setTransform(canvas.width / BASE_W, 0, 0, canvas.height / BASE_H, 0, 0);
  }

  function resetGame() {
    const puzzle = generatePuzzle();
    state.puzzleSeed = puzzle.seed;
    state.puzzleSignature = puzzle.signature || null;
    if (puzzle.signature && !state.puzzleHistory.includes(puzzle.signature)) {
      state.puzzleHistory.push(puzzle.signature);
      if (state.puzzleHistory.length > 12) state.puzzleHistory.shift();
    }

    state.mode = "playing";
    state.time = 0;
    state.score = 0;
    state.readings = 0;
    state.levelTime = CHALLENGE_DURATION;
    state.challengeExpired = false;
    state.movementCount = 0;
    state.targetIndex = 0;
    state.selectedIndex = null;
    state.movingIndex = null;
    state.referenceIndex = null;
    state.lastMeasurement = null;
    state.measurementConfirmation = null;
    state.measurementConfirmationTimer = 0;
    state.actionFeedback = null;
    state.actionFeedbackTimer = 0;
    state.collisionWarning = null;
    state.warningTimer = 0;
    state.contaminationActive = false;
    state.contaminationCycle = 0;
    state.contaminationTimer = CONTAMINATION_PATTERNS[0].interval;
    state.contaminationWarningTimer = 5;
    state.contaminationPattern = null;
    state.contaminationAlertPlayed = false;
    state.sporesActive = true;
    state.player = { x: 150, y: 490, vx: 0, aim: -0.15, facing: 1 };
    state.particles = [];
    state.ripples = [];
    state.readingsList = [];
    state.placementEffects = [];
    state.movementTrails = [];
    state.blockedMovementPreview = null;
    state.postContaminationReadings = 0;
    state.contaminationRecoveryDeadline = 0;
    state.contaminationCompletedCycles = 0;
    state.currentMissionIndex = 0;
    state.missions = createMissionObjectives(puzzle);
    plants.forEach((p, index) => {
      const generated = puzzle.nodes[index];
      p.measured = false;
      p.moveProgress = 1;
      p.x = generated.startingX;
      p.base = 560;
      p.fromX = p.x;
      p.fromH = p.h;
      p.targetX = p.x;
      p.targetH = p.h;
      p.railId = null;
      p.elevation = null;
      p.targetRail = generated.targetRail;
      p.targetElevation = generated.targetElevation;
      p.permittedRailIds = generated.permittedRailIds.slice();
    });
    startPanel.classList.add("hidden");
    resultPanel.classList.add("hidden");
    gameControls.classList.remove("hidden");
    pauseButton.classList.remove("hidden");
    resumeButton.classList.add("hidden");
    missionHud.classList.remove("hidden");
    renderMissionHud();
    initializeSpores();
  }

  function startGame() { resetGame(); }

  function finishGame() {
    if (state.mode === "finished") return;
    state.mode = "finished";
    const complete = plants.every(p => p.measured);
    playCompletionSound(complete);

    if (complete && state.collisionErrors === 0 && state.failedObjectives === 0 && !state.challengeBonusAwarded) {
      state.challengeBonusAwarded = true;
      addScoreFeedback(250, "COLLISION-FREE BONUS +250", "#aef0c3");
    }

    if (!complete && state.challengeExpired) {
      const failedCount = plants.length - state.readings;
      if (failedCount > 0) {
        state.failedObjectives += failedCount;
        addScoreFeedback(-failedCount * 40, `FAILED OBJECTIVES -${failedCount * 40}`);
      }
    }

    document.getElementById("finalScore").textContent = String(state.score);
    if (state.challengeExpired) {
      document.getElementById("resultTitle").textContent = "Time Expired";
      document.getElementById("resultText").textContent = `The survey window closed. ${state.readings} of ${plants.length} specimens were linked.`;
    } else {
      document.getElementById("resultTitle").textContent = complete ? "Network Restored" : "Survey Recorded";
      document.getElementById("resultText").textContent = complete
        ? "Every specimen is linked. The conservatory's botanical network is glowing once more."
        : `${state.readings} of ${plants.length} specimens were linked before the field period ended.`;
    }
    resultPanel.classList.remove("hidden");
    gameControls.classList.add("hidden");
    missionHud.classList.add("hidden");
  }

  function update(dt) {
    state.time += dt;
    if (state.mode !== "playing") return;

    if (state.blockedMovementPreview) {
      state.blockedMovementPreview.life -= dt;
      if (state.blockedMovementPreview.life <= 0) state.blockedMovementPreview = null;
    }

    const gameStateValidation = validateGameState("update");
    if (!gameStateValidation.valid) {
      state.collisionErrors += 1;
      state.failedObjectives += 1;
      setCollisionWarning(`Invalid game state blocked: ${gameStateValidation.reason}`, gameStateValidation.occupant ? plants.indexOf(gameStateValidation.occupant) : state.selectedIndex);
    }

    state.levelTime = Math.max(0, state.levelTime - dt);
    if (state.levelTime <= 0) {
      state.challengeExpired = true;
      finishGame();
      return;
    }
    if (state.readings >= plants.length) {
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
    state.placementEffects.forEach(effect => effect.life -= dt);
    state.placementEffects = state.placementEffects.filter(effect => effect.life > 0);
    state.movementTrails.forEach(trail => trail.life -= dt * 1.25);
    state.movementTrails = state.movementTrails.filter(trail => trail.life > 0);

    if (state.warningTimer > 0) {
      state.warningTimer -= dt;
      if (state.warningTimer <= 0) state.collisionWarning = null;
    }

    if (state.measurementConfirmationTimer > 0) {
      state.measurementConfirmationTimer -= dt;
      if (state.measurementConfirmation) {
        state.measurementConfirmation.life = Math.max(0, state.measurementConfirmationTimer / 2.2);
      }
      if (state.measurementConfirmationTimer <= 0) state.measurementConfirmation = null;
    }

    if (state.actionFeedbackTimer > 0) {
      state.actionFeedbackTimer -= dt;
      if (state.actionFeedbackTimer <= 0) state.actionFeedback = null;
    }

    if (state.scorePulse > 0) state.scorePulse = Math.max(0, state.scorePulse - dt * 3.2);
    state.scoreFeedback.forEach(feedback => {
      feedback.life -= dt * 1.15;
      feedback.y -= dt * 28;
    });
    state.scoreFeedback = state.scoreFeedback.filter(feedback => feedback.life > 0);

    state.contaminationTimer -= dt;

    if (!state.contaminationActive && state.contaminationTimer <= 5) {
      state.contaminationWarningTimer = Math.max(0, state.contaminationTimer);
    } else if (!state.contaminationActive) {
      state.contaminationWarningTimer = 5;
    }

    if (state.contaminationActive) {
      if (state.contaminationTimer <= 0) {
        state.contaminationActive = false;
        state.sporesActive = true;
        state.selectedIndex = null;
        state.contaminationCycle += 1;
        state.contaminationCompletedCycles = state.contaminationCycle;
        state.contaminationRecoveryDeadline = state.time + 18;
        updateMissionProgress();
        state.contaminationPattern = null;
        state.sporeDensity = 54;
        state.environmentalSpeed = 1;
        state.contaminationAlertPlayed = false;
        synchronizeSporeDensity(54);

        const nextPatternIndex = Math.min(CONTAMINATION_PATTERNS.length - 1, Math.floor(state.contaminationCycle / 2));
        const nextPattern = CONTAMINATION_PATTERNS[nextPatternIndex];
        state.contaminationTimer = nextPattern.interval;
        state.contaminationWarningTimer = 5;
        burst(state.player.x, state.player.y - 20, 18, "#9fd69c");
      }
    } else if (state.contaminationTimer <= 0) {
      const patternIndex = Math.min(CONTAMINATION_PATTERNS.length - 1, Math.floor(state.contaminationCycle / 2));
      const pattern = CONTAMINATION_PATTERNS[patternIndex];
      const safeDuration = Math.max(3, Math.min(pattern.duration, state.levelTime - 8));

      state.contaminationActive = true;
      state.contaminationPattern = pattern;
      state.sporeDensity = pattern.density;
      state.environmentalSpeed = pattern.speed;
      state.contaminationTimer = safeDuration;
      synchronizeSporeDensity(pattern.density);

      if (!state.contaminationAlertPlayed) {
        state.contaminationAlertPlayed = true;
        playContaminationSound();
      }

      state.sporesActive = true;
      state.movingIndex = null;
      setCollisionWarning(`${pattern.name}: node adjustments locked`, null);
    }

    plants.forEach(plant => {
      if (!state.contaminationActive && plant.moveProgress < 1) {
        plant.moveProgress = Math.min(1, plant.moveProgress + dt / (plant.moveDuration || .8));
        const eased = plant.moveProgress * plant.moveProgress * (3 - 2 * plant.moveProgress);
        plant.x = plant.fromX + (plant.targetX - plant.fromX) * eased;
        plant.h = plant.fromH + (plant.targetH - plant.fromH) * eased;

        if (plant.moveProgress >= 1) {
          plant.x = plant.targetX;
          plant.h = plant.targetH;
          state.movingIndex = null;
          const placedY = plant.base - plant.h;
          state.placementEffects.push({ x: plant.x, y: placedY, life: 1 });
          state.ripples.push({ x: plant.x, y: placedY, life: 1 });
          burst(plant.x, placedY, 16, "#f3df91");
        }
      }
    });

    state.targetIndex = plants.reduce((best, plant, i) => {
      const old = plants[best];
      return Math.abs(plant.x - p.x) < Math.abs(old.x - p.x) ? i : best;
    }, 0);

    state.spores.forEach(spore => {
      spore.phase += dt * spore.drift;
      spore.turnTimer -= dt;

      if (spore.turnTimer <= 0) {
        spore.targetDirection += (Math.random() - .5) * 1.1;
        spore.targetDirection = Math.max(-1, Math.min(1, spore.targetDirection));
        spore.turnTimer = .8 + Math.random() * 2.8;
        spore.speed = spore.minSpeed + Math.random() * (spore.maxSpeed - spore.minSpeed);
      }

      const pattern = state.contaminationPattern;
      const speedScale = state.environmentalSpeed;
      const patternDirection = pattern ? pattern.direction : 1;

      spore.direction += (spore.targetDirection * patternDirection - spore.direction) * dt * .32;
      spore.vx += (spore.direction * spore.speed * speedScale - spore.vx) * dt * 1.15;

      let verticalForce = Math.sin(spore.phase * .73) * spore.speed * .22;
      if (pattern && pattern.id === "downburst") verticalForce -= spore.speed * .72 * speedScale;
      if (pattern && pattern.id === "pulse") verticalForce += Math.sin(state.time * 3.4 + spore.phase) * spore.speed * .6;
      if (pattern && pattern.id === "crosswind") verticalForce += Math.cos(spore.phase * 1.4) * spore.speed * .38;
      spore.vy += (verticalForce - spore.vy) * dt * .7;

      spore.x += spore.vx * dt + Math.sin(spore.phase) * spore.drift * 2.2 * dt;
      spore.y += spore.vy * dt + Math.cos(spore.phase * .55) * spore.drift * 1.1 * dt;

      if (spore.x < -16) spore.x = BASE_W + 16;
      if (spore.x > BASE_W + 16) spore.x = -16;
      if (spore.y < 62) spore.y = 548;
      if (spore.y > 552) spore.y = 68;
    });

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
      if (!plant.railId) {
        state.failedObjectives += 1;
        addScoreFeedback(-20, "NO RAIL ASSIGNMENT -20");
        setActionFeedback(`${plant.id} has not been assigned to a rail.`, "error", state.targetIndex);
        burst(tipX, tipY, 8, "#bcae78");
        return;
      }

      if (plant.railId !== plant.targetRail) {
        state.failedObjectives += 1;
        addScoreFeedback(-20, "WRONG RAIL -20");
        setActionFeedback(`${plant.id} requires Rail ${plant.targetRail}.`, "error", state.targetIndex);
        burst(tipX, tipY, 8, "#bcae78");
        return;
      }

      const elevationError = Math.abs(plant.elevation - plant.targetElevation);
      if (elevationError > 0.75) {
        state.failedObjectives += 1;
        addScoreFeedback(-20, "ELEVATION ERROR -20");
        setActionFeedback(`${plant.id}: target ${plant.targetElevation} m (error ${elevationError.toFixed(1)} m).`, "error", state.targetIndex);
        burst(tipX, tipY, 8, "#bcae78");
        return;
      }

      const rail = measurementRails.find(candidate => candidate.id === plant.railId);
      const elevation = plant.elevation;

      const reference = state.referenceIndex === null ? null : plants[state.referenceIndex];
      const measurement = getElevationDifference(plant, reference);
      plant.measured = true;
      state.readings++;
      state.objectivesLocked++;
      state.objectiveScore += 180;
      state.lastMeasurement = {
        plantId: plant.id,
        railId: rail.id,
        elevation: measurement.absolute,
        difference: measurement.difference,
        referenceId: reference ? reference.id : null,
        referenceElevation: reference ? measurement.reference : null
      };
      state.referenceIndex = plants.indexOf(plant);
      if (state.contaminationCompletedCycles > 0) state.postContaminationReadings++;
      updateMissionProgress();

      const accuracy = Math.max(0, 1 - distance / 155);
      const measurementPoints = 70 + Math.round(accuracy * 30);
      const efficiencyBonus = state.movementCount <= plants.length ? 15 : 0;
      playMeasurementSound();
      addScoreFeedback(measurementPoints + efficiencyBonus + 180, `NODE SECURED +${measurementPoints + efficiencyBonus + 180}`, "#f2dda0");

      state.measurementConfirmation = { x: targetX, y: targetY, life: 1 };
      state.measurementConfirmationTimer = 2.2;
    } else {
      state.failedObjectives += 1;
      addScoreFeedback(-15, "INVALID MEASUREMENT -15");
      burst(tipX, tipY, 7, "#bcae78");
    }
  }

  function selectNodeAt(canvasX, canvasY) {
    let hitIndex = null;

    plants.forEach((plant, index) => {
      const nodeX = plant.x;
      const nodeY = plant.base - plant.h;
      const distance = Math.hypot(canvasX - nodeX, canvasY - nodeY);
      if (distance <= 48) hitIndex = index;
    });

    state.selectedIndex = hitIndex;
    if (hitIndex !== null) {
      state.targetIndex = hitIndex;
      playSelectionSound();
      burst(plants[hitIndex].x, plants[hitIndex].base - plants[hitIndex].h, 8, "#f2d98b");
    }
  }

  function moveSelectedToRail(canvasX, canvasY) {
    if (state.selectedIndex === null) return false;

    const rail = measurementRails.find(candidate => pointInsideRail(canvasX, canvasY, candidate));
    if (!rail) {
      state.blockedMovementPreview = { x: canvasX, y: canvasY, code: "shaft-boundary", life: 1.4 };
      playCollisionSound();
      setCollisionWarning("Blocked: pointer is outside every measurement shaft", state.selectedIndex);
      return true;
    }

    const plant = plants[state.selectedIndex];
    const clampedY = Math.max(rail.top, Math.min(rail.bottom - 10, canvasY));
    const targetElevation = canvasYToElevation(clampedY, rail);

    const validation = validateMovement(plant, rail, clampedY);
    if (!validation.valid) {
      state.collisionErrors += 1;
      state.failedObjectives += 1;
      state.blockedMovementPreview = { x: rail.x, y: clampedY, code: validation.code, life: 1.8 };
      playCollisionSound();
      setActionFeedback(validation.reason, "error", validation.occupant ? plants.indexOf(validation.occupant) : state.selectedIndex);
      burst(rail.x, clampedY, 10, "#cf604f");
      return true;
    }

    const movementEfficiency = state.movementCount === 0 ? 25 : 20;
    playMovementSound();
    addScoreFeedback(movementEfficiency, `NODE ARRANGED +${movementEfficiency}`, "#d8efad");
    setActionFeedback(validation.reason, "valid", state.selectedIndex);
    state.blockedMovementPreview = null;
    plant.fromX = plant.x;
    plant.fromH = plant.h;
    plant.targetX = rail.x;
    plant.targetH = plant.base - clampedY;
    plant.moveProgress = 0;
    plant.moveDuration = .8;
    state.movementTrails.push({
      plant,
      fromX: plant.fromX,
      fromY: plant.base - plant.fromH,
      toX: rail.x,
      toY: clampedY,
      life: 1
    });
    state.movementCount += 1;
    plant.railId = rail.id;
    plant.elevation = targetElevation;
    state.movingIndex = state.selectedIndex;

    burst(rail.x, clampedY, 14, "#e9d98a");
    return true;
  }

  function addScoreFeedback(delta, label, color = null) {
    state.score = Math.max(0, state.score + delta);
    state.scorePulse = 1;
    state.scoreFeedback.push({
      delta,
      label,
      life: 1,
      x: 125,
      y: 612,
      color: color || (delta >= 0 ? "#f4dda0" : "#ffad9b")
    });
  }

  function setCollisionWarning(message, nodeIndex = null) {
    state.collisionWarning = { message, nodeIndex };
    state.warningTimer = 2.8;
  }

  function setActionFeedback(message, type = "info", nodeIndex = null) {
    state.actionFeedback = { message, type, nodeIndex };
    state.actionFeedbackTimer = 2.6;
    setCollisionWarning(message, nodeIndex);
  }

  function validateRailDestination(plant, rail, targetY) {
    return validateMovement(plant, rail, targetY);
  }

  function circlesOverlap(ax, ay, ar, bx, by, br) {
    const dx = ax - bx;
    const dy = ay - by;
    const radii = ar + br;
    return dx * dx + dy * dy < radii * radii;
  }

  function pointInsideRail(canvasX, canvasY, rail) {
    return canvasX >= rail.leftBound && canvasX <= rail.rightBound
      && canvasY >= rail.top && canvasY <= rail.bottom;
  }

  function getNodeCenter(plant) {
    return { x: plant.x, y: plant.base - plant.h };
  }

  function validateMovement(plant, rail, targetY, options = {}) {
    const result = {
      valid: false,
      code: "invalid",
      reason: "Invalid movement request.",
      occupant: null,
      targetX: rail ? rail.x : null,
      targetY: Number.isFinite(targetY) ? targetY : null
    };

    if (!plant || !rail || !Number.isFinite(targetY)) {
      return { ...result, code: "invalid-request", reason: "Invalid node, rail, or destination." };
    }

    if (state.mode !== "playing") {
      return { ...result, code: "game-paused", reason: "Movement is locked while the survey is paused or finished." };
    }

    if (state.contaminationActive) {
      return { ...result, code: "contamination", reason: "Contamination window: shaft movement is locked." };
    }

    if (plant.measured) {
      return { ...result, code: "node-secured", reason: `${plant.id} is already secured and cannot move.` };
    }

    if (plant.moveProgress < 1) {
      return { ...result, code: "node-moving", reason: `${plant.id} is already in motion. Wait for it to settle.` };
    }

    if (state.movingIndex !== null && state.movingIndex !== plants.indexOf(plant)) {
      return { ...result, code: "movement-active", reason: "Another node is still moving. Wait for it to settle." };
    }

    const destinationX = rail.x;
    const destinationY = targetY;

    if (destinationX - NODE_SPRITE_RADIUS < CANVAS_SAFE_X.left
      || destinationX + NODE_SPRITE_RADIUS > CANVAS_SAFE_X.right
      || destinationY - NODE_SPRITE_RADIUS < rail.top
      || destinationY + NODE_SPRITE_RADIUS > rail.bottom) {
      return { ...result, code: "shaft-boundary", reason: `Canvas and shaft boundary exceeded for ${rail.shaftId}.` };
    }

    if (destinationY < rail.top || destinationY > rail.bottom) {
      return { ...result, code: "shaft-boundary", reason: `${rail.shaftId} boundary exceeded; destination remains inside ${rail.top}-${rail.bottom}px.` };
    }

    if (!Array.isArray(plant.permittedRailIds) || !plant.permittedRailIds.includes(rail.id)) {
      return {
        ...result,
        code: "shaft-route",
        reason: `${plant.id} cannot enter ${rail.shaftId}. Permitted routes: ${plant.permittedRailIds.join(" → ")}.`
      };
    }

    const occupiedRails = new Set(plants.filter(occupant => occupant !== plant && occupant.railId).map(occupant => occupant.railId));

    for (const occupant of plants) {
      if (occupant === plant || occupant.moveProgress < 1) continue;

      const occupantCenter = getNodeCenter(occupant);

      if (occupant.railId === rail.id
        && circlesOverlap(destinationX, destinationY, NODE_COLLISION_RADIUS,
          occupantCenter.x, occupantCenter.y, NODE_COLLISION_RADIUS)) {
        return {
          ...result,
          code: "node-collision",
          occupant,
          reason: `Circular node collision: ${plant.id} overlaps ${occupant.id} in ${rail.shaftId}.`
        };
      }

      if (occupant.railId === rail.id
        && Math.abs(occupantCenter.y - destinationY) < NODE_VERTICAL_CLEARANCE) {
        return {
          ...result,
          code: occupant.polarity === plant.polarity ? "same-charge" : "spatial-collision",
          occupant,
          reason: occupant.polarity === plant.polarity
            ? `Same charge rejected: ${plant.id} and ${occupant.id} cannot share ${rail.shaftId}.`
            : `Vertical clearance violation: ${plant.id} needs ${NODE_VERTICAL_CLEARANCE}px from ${occupant.id}.`
        };
      }

      if (occupiedRails.has(occupant.railId)
        && occupant.railId !== rail.id
        && Math.abs(occupantCenter.x - destinationX) < NODE_SPRITE_RADIUS
        && Math.abs(occupantCenter.y - destinationY) < NODE_COLLISION_RADIUS * 2) {
        return {
          ...result,
          code: "shaft-collision",
          occupant,
          reason: `Cross-shaft collision with ${occupant.id} near ${rail.shaftId}.`
        };
      }
    }

    return {
      valid: true,
      code: "valid",
      reason: `Valid route: ${plant.id} may enter ${rail.shaftId} through Rail ${rail.id}.`,
      occupant: null,
      targetX: destinationX,
      targetY: destinationY
    };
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

    for (let x = 145, i = 0; x < 1200; x += 190, i++) {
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

    if (state.selectedIndex === i && state.mode === "playing") {
      ctx.save();
      const pulse = 42 + Math.sin(state.time * 5) * 4;
      ctx.shadowColor = "rgba(255,225,126,.95)";
      ctx.shadowBlur = 18 + Math.sin(state.time * 5) * 6;
      ctx.strokeStyle = "#ffe59a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(plant.x, plant.base - plant.h, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = .22;
      ctx.fillStyle = "#fff0a5";
      ctx.beginPath();
      ctx.arc(plant.x, plant.base - plant.h, pulse + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();

    if (state.collisionWarning && state.collisionWarning.nodeIndex === i) {
      ctx.save();
      const pulse = 48 + Math.sin(state.time * 12) * 7;
      const shakeX = Math.sin(state.time * 18) * 4;
      ctx.translate(shakeX, 0);
      ctx.shadowColor = "rgba(205,78,67,.95)";
      ctx.shadowBlur = 24;
      ctx.strokeStyle = "#d95e51";
      ctx.lineWidth = 5;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(plant.x, plant.base - plant.h, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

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

    ctx.fillStyle = "rgba(28,60,48,.90)";
    roundedRect(35, 638, 1210, 58, 14); ctx.fill();

    const railOccupancy = measurementRails.map(rail =>
      `${rail.id}:${plants.filter(plant => plant.railId === rail.id).length}`
    ).join("  ");

    ctx.save();
    const pulseScale = 1 + state.scorePulse * .16;
    ctx.translate(58, 661);
    ctx.scale(pulseScale, pulseScale);
    ctx.fillStyle = "#f1d77f";
    ctx.font = "700 11px DM Sans";
    ctx.textAlign = "left";
    ctx.fillText(`SCORE ${state.score}`, 0, 0);
    ctx.restore();

    ctx.fillStyle = "#e9dfba";
    ctx.font = "600 10px DM Sans";
    ctx.fillText(`RAILS ${railOccupancy}`, 58, 682);

    ctx.fillStyle = "#d8e1b9";
    ctx.textAlign = "left";
    ctx.fillText(`OBJECTIVES  ${state.objectivesLocked}/${plants.length} SECURED  ·  ERRORS ${state.failedObjectives}  ·  TIME ${Math.max(0, Math.ceil(state.levelTime))}s`, 58, 682);

    ctx.fillStyle = "#d8e1b9";
    ctx.textAlign = "center";
    ctx.fillText(`STATUS ${state.contaminationActive ? "CONTAMINATION" : state.collisionWarning ? "COLLISION" : state.movingIndex !== null ? "MOVING" : "ACTIVE"}`, 1222, 661);

    state.scoreFeedback.forEach((feedback, index) => {
      ctx.save();
      ctx.globalAlpha = feedback.life;
      ctx.textAlign = "left";
      ctx.font = "700 12px DM Sans";
      ctx.fillStyle = feedback.color;
      ctx.fillText(feedback.label, feedback.x, feedback.y - index * 18);
      ctx.restore();
    });

    if (state.lastMeasurement) {
      const measurement = state.lastMeasurement;
      const differenceText = measurement.referenceId
        ? `${measurement.difference >= 0 ? "+" : ""}${measurement.difference.toFixed(1)} m Δ vs ${measurement.referenceId}`
        : "BASE REFERENCE";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(55,91,70,.96)";
      roundedRect(785, 92, 290, 54, 12); ctx.fill();
      ctx.fillStyle = "#e6efca";
      ctx.font = "700 10px DM Sans";
      ctx.fillText(`MEASURED ${measurement.plantId} · RAIL ${measurement.railId}`, 930, 110);
      ctx.fillStyle = "#f1dda1";
      ctx.font = "700 13px DM Sans";
      ctx.fillText(`${measurement.elevation.toFixed(1)} m  ·  ${differenceText}`, 930, 132);
    }

    if (state.actionFeedback) {
      const feedback = state.actionFeedback;
      const isValid = feedback.type === "valid";
      ctx.textAlign = "center";
      ctx.save();
      ctx.fillStyle = isValid ? "rgba(48,105,75,.96)" : "rgba(125,68,57,.96)";
      roundedRect(310, 92, 660, 54, 12); ctx.fill();
      ctx.strokeStyle = isValid ? "rgba(204,232,167,.9)" : "rgba(242,164,137,.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(310, 92, 660, 54, 12); ctx.stroke();
      ctx.fillStyle = isValid ? "#daf0bd" : "#ffe0cf";
      ctx.font = "700 11px DM Sans";
      ctx.fillText(isValid ? `✓ ${feedback.message}` : `! ${feedback.message}`, 640, 124);
      ctx.restore();
    }

    // Dedicated staged-mission HUD
    ctx.save();
    ctx.fillStyle = "rgba(24, 55, 45, .94)";
    roundedRect(35, 92, 310, 188, 12); ctx.fill();
    ctx.strokeStyle = "rgba(218,199,143,.42)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#f1d77f";
    ctx.font = "700 12px DM Sans";
    ctx.fillText("MISSION CHAIN", 55, 116);

    state.missions.forEach((mission, index) => {
      const y = 139 + index * 34;
      const completed = mission.completed;
      const locked = !mission.unlocked;

      ctx.fillStyle = completed ? "#aef0c3" : locked ? "rgba(216,225,185,.38)" : "#d8e1b9";
      ctx.font = "700 10px DM Sans";
      ctx.fillText(completed ? "✓" : locked ? "◇" : String(index + 1).padStart(2, "0"), 55, y);

      ctx.fillStyle = completed ? "#aef0c3" : locked ? "rgba(216,225,185,.48)" : "#f4edda";
      ctx.font = "600 10px DM Sans";
      ctx.fillText(mission.title, 78, y);

      ctx.fillStyle = locked ? "rgba(216,225,185,.38)" : "#bfcdb2";
      ctx.font = "500 9px DM Sans";
      ctx.fillText(locked ? "LOCKED — complete previous objective" : `${mission.detail}  ·  ${mission.progress}/${mission.required}`, 78, y + 13);

      ctx.fillStyle = "rgba(216,225,185,.16)";
      roundedRect(78, y + 17, 245, 3, 2); ctx.fill();
      ctx.fillStyle = completed ? "#aef0c3" : "#d7bb77";
      roundedRect(78, y + 17, 245 * Math.max(0, Math.min(1, mission.progress / mission.required)), 3, 2); ctx.fill();
    });
    ctx.restore();
  }

  function createPuzzleRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function randomInteger(random, minimum, maximum) {
    return minimum + Math.floor(random() * (maximum - minimum + 1));
  }

  function shuffledArray(items, random) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function generatePuzzle() {
    const railIds = measurementRails.map(rail => rail.id);
    const random = createPuzzleRandom((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
    const startingPositions = shuffledArray([150, 210, 300, 510, 690, 780, 870, 1050, 1120, 1180], random);
    const targetRails = shuffledArray(railIds.concat(railIds, railIds), random).slice(0, 10);
    const nodes = plants.map((plant, i) => {
      const targetRail = targetRails[i];
      const railIndex = railIds.indexOf(targetRail);
      const routeStart = Math.max(0, railIndex - 1);
      const routeEnd = Math.min(4, railIndex + 2);
      const permittedRailIds = railIds.slice(routeStart, routeEnd + 1);
      if (!permittedRailIds.includes(targetRail)) permittedRailIds.push(targetRail);
      const targetElevation = [8, 12, 16, 20, 24, 10, 14, 18, 22, 26][i];
      return { id: plant.id, startingX: startingPositions[i], targetRail, targetElevation, permittedRailIds };
    });
    const signature = nodes.map(node => `${node.id}:${node.targetRail}:${node.targetElevation}`).join("|");
    return { seed: Date.now(), nodes, signature };
  }

  function createMissionObjectives(puzzle) {
    const targetRails = [...new Set(puzzle.nodes.map(node => node.targetRail))];
    const firstPair = puzzle.nodes.slice(0, 2).map(node => node.id);
    return [
      { id: "calibration", title: "Calibration Pair", detail: `Secure ${firstPair.join(" + ")}`, type: "count", required: 2, progress: 0, unlocked: true, completed: false, pairIds: firstPair },
      { id: "vertical-survey", title: "Vertical Survey", detail: "Secure 3 nodes at distinct elevations", type: "elevations", required: 3, progress: 0, unlocked: false, completed: false },
      { id: "shaft-network", title: "Five-Shaft Network", detail: `Survey across ${Math.min(5, targetRails.length)} shafts`, type: "shafts", required: Math.min(5, targetRails.length), progress: 0, unlocked: false, completed: false },
      { id: "contamination", title: "Contamination Recovery", detail: "Survive 1 cycle, then secure 2 nodes within 18s", type: "contamination", required: 3, progress: 0, unlocked: false, completed: false },
      { id: "conservatory-master", title: "Conservatory Master", detail: "Secure all 10 nodes at exact elevations", type: "all", required: 10, progress: 0, unlocked: false, completed: false }
    ];
  }

  function renderMissionHud() {
    if (!missionList || !missionHudStatus) return;
    const completedCount = state.missions.filter(mission => mission.completed).length;
    missionHudStatus.textContent = `${completedCount}/${state.missions.length}`;
    missionList.replaceChildren();
    state.missions.forEach((mission, index) => {
      const item = document.createElement("li");
      item.className = `mission-item${mission.completed ? " completed" : ""}${mission.unlocked ? "" : " locked"}`;
      const marker = document.createElement("span");
      marker.className = "mission-marker";
      marker.textContent = mission.completed ? "✓" : mission.unlocked ? String(index + 1).padStart(2, "0") : "◇";
      const copy = document.createElement("div");
      copy.className = "mission-copy";
      const title = document.createElement("strong");
      title.textContent = mission.title;
      const detail = document.createElement("span");
      detail.textContent = mission.unlocked ? `${mission.detail} · ${Math.min(mission.required, mission.progress)}/${mission.required}` : "LOCKED — complete previous objective";
      const track = document.createElement("div");
      track.className = "mission-progress-track";
      const bar = document.createElement("span");
      bar.style.width = `${Math.max(0, Math.min(100, mission.progress / mission.required * 100))}%`;
      track.appendChild(bar);
      copy.append(title, detail, track);
      item.append(marker, copy);
      missionList.appendChild(item);
    });
  }

  function updateMissionProgress() {
    if (!state.missions?.length) return;
    for (let i = 0; i < state.missions.length; i++) {
      const mission = state.missions[i];
      if (i > 0) mission.unlocked = state.missions[i - 1].completed;
      if (!mission.unlocked) continue;
      if (mission.type === "count") {
        mission.progress = Math.min(mission.required, plants.filter(p => mission.pairIds.includes(p.id) && p.measured).length);
      } else if (mission.type === "elevations") {
        mission.progress = Math.min(3, new Set(plants.filter(p => p.measured).map(p => Math.round(p.targetElevation))).size);
      } else if (mission.type === "shafts") {
        mission.progress = Math.min(mission.required, new Set(plants.filter(p => p.measured).map(p => p.railId)).size);
      } else if (mission.type === "contamination") {
        const cycle = state.contaminationCompletedCycles >= 1 ? 1 : 0;
        const valid = state.contaminationRecoveryDeadline > 0 && state.time <= state.contaminationRecoveryDeadline;
        mission.progress = cycle + (valid ? Math.min(2, state.postContaminationReadings) : 0);
      } else if (mission.type === "all") {
        mission.progress = state.readings;
      }
      const justCompleted = !mission.completed;
      mission.completed = mission.progress >= mission.required;
      if (justCompleted && mission.completed) {
        addScoreFeedback(300, `${mission.title.toUpperCase()} COMPLETE +300`, "#f2dda0");
      }
    }
    renderMissionHud();
  }
  const LEVELS = [
    { id: 1, name: "Outer Conservatory", duration: 105, movementLimit: 14 },
    { id: 2, name: "Spore Gallery", duration: 95, movementLimit: 12 },
    { id: 3, name: "Containment Core", duration: 85, movementLimit: 10 }
  ];
  const ACHIEVEMENTS = [
    { id: "first_measurement", title: "First Reading", description: "Complete one successful measurement" },
    { id: "surveyor", title: "Master Surveyor", description: "Complete 7 successful measurements" },
    { id: "collision_free", title: "Untouchable", description: "Finish a mission without collisions" },
    { id: "efficient", title: "Precision Pilot", description: "Finish within the level movement limit" },
    { id: "all_levels", title: "Conservatory Champion", description: "Complete all three levels" }
  ];

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved || typeof saved !== "object") return JSON.parse(JSON.stringify(defaultProgress));
      return {
        ...JSON.parse(JSON.stringify(defaultProgress)),
        ...saved,
        unlockedLevels: Array.isArray(saved.unlockedLevels) ? saved.unlockedLevels : [1],
        completedLevels: Array.isArray(saved.completedLevels) ? saved.completedLevels : [],
        achievements: saved.achievements && typeof saved.achievements === "object" ? saved.achievements : {},
        settings: { ...defaultProgress.settings, ...(saved.settings || {}) },
        highScores: saved.highScores && typeof saved.highScores === "object" ? saved.highScores : {}
      };
    } catch (_) { return JSON.parse(JSON.stringify(defaultProgress)); }
  }

  function saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch (_) {}
  }

  function unlockAchievement(id) {
    if (progress.achievements[id]) return false;
    progress.achievements[id] = { unlockedAt: Date.now() };
    const achievement = ACHIEVEMENTS.find(item => item.id === id);
    if (achievement && achievementToast) {
      achievementToastTitle.textContent = achievement.title;
      achievementToast.classList.remove("hidden");
      window.clearTimeout(unlockAchievement.toastTimer);
      unlockAchievement.toastTimer = window.setTimeout(() => achievementToast.classList.add("hidden"), 3200);
    }
    saveProgress();
    renderProgression();
  }

  function renderProgression() {
    if (!levelSelect || !achievementList) return;
    totalScoreDisplay.textContent = `${Math.max(0, progress.lifetimeScore).toLocaleString()} pts`;
    levelSelect.replaceChildren();

    LEVELS.forEach(level => {
      const unlocked = progress.unlockedLevels.includes(level.id);
      const completed = progress.completedLevels.includes(level.id);
      const button = document.createElement("button");
      button.type = "button";
      button.className = `level-card${unlocked ? "" : " locked"}${state.activeLevel === level.id ? " active" : ""}`;
      button.disabled = !unlocked;
      button.innerHTML = `<span class="level-number">${completed ? "✓" : String(level.id).padStart(2, "0")}</span><span><strong>${level.name}</strong><small>${unlocked ? (progress.highScores[level.id] ? `Best ${progress.highScores[level.id]}` : "Available") : "Locked"}</small></span>`;
      button.addEventListener("click", () => { state.activeLevel = level.id; renderProgression(); });
      levelSelect.appendChild(button);
    });

    achievementList.replaceChildren();
    ACHIEVEMENTS.forEach(achievement => {
      const unlocked = Boolean(progress.achievements[achievement.id]);
      const item = document.createElement("div");
      item.className = `achievement-item${unlocked ? " unlocked" : ""}`;
      item.innerHTML = `<span class="achievement-icon">${unlocked ? "◆" : "◇"}</span><span><strong>${achievement.title}</strong><small>${achievement.description}</small></span>`;
      achievementList.appendChild(item);
    });
    achievementCount.textContent = `${Object.keys(progress.achievements).length}/${ACHIEVEMENTS.length}`;
  }

  progress = loadProgress();
})();
