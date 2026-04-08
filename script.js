const bodyEl = document.body;
const timerEl = document.getElementById("timer");
const statusEl = document.getElementById("status");

const minutesInput = document.getElementById("minutes");
const secondsInput = document.getElementById("seconds");
const delayInput = document.getElementById("delay");

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const resetBtn = document.getElementById("resetBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");

const fightSound = new Audio("./sounds/fight.mp3");
const beepSound = new Audio("./sounds/beep.mp3");
const endSound = new Audio("./sounds/end.mp3");

fightSound.preload = "auto";
beepSound.preload = "auto";
endSound.preload = "auto";

let totalDurationMs = 60000;
let remainingMs = totalDurationMs;

let isRunning = false;
let isIntroRunning = false;
let animationFrameId = null;
let endTimestamp = 0;
let introTimers = [];
let lastBeepSecond = null;
let hasFinished = false;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function formatTime(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const safeSeconds = Math.max(0, totalSeconds);
  const minutes = String(Math.floor(safeSeconds / 60)).padStart(2, "0");
  const seconds = String(safeSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function updateTimerClasses() {
  timerEl.classList.remove("warning", "danger");

  const secondsLeft = Math.ceil(remainingMs / 1000);

  if (secondsLeft <= 10 && secondsLeft > 0) {
    timerEl.classList.add("danger");
  } else if (secondsLeft <= 30) {
    timerEl.classList.add("warning");
  }
}

function render() {
  timerEl.textContent = formatTime(remainingMs);
  updateTimerClasses();
}

function updateInputsState() {
  const disabled = isRunning || isIntroRunning;
  minutesInput.disabled = disabled;
  secondsInput.disabled = disabled;
  delayInput.disabled = disabled;
}

function enterRunningMode() {
  bodyEl.classList.add("running-mode");
  updateInputsState();
}

function leaveRunningMode() {
  bodyEl.classList.remove("running-mode");
  updateInputsState();
}

function syncDurationFromInputs() {
  const minutes = clamp(parseInt(minutesInput.value || "0", 10), 0, 999);
  const seconds = clamp(parseInt(secondsInput.value || "0", 10), 0, 59);

  minutesInput.value = minutes;
  secondsInput.value = seconds;

  totalDurationMs = (minutes * 60 + seconds) * 1000;
  remainingMs = totalDurationMs;
  hasFinished = false;

  render();
}

function stopAnimationLoop() {
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
}

function clearIntroTimers() {
  introTimers.forEach((id) => clearTimeout(id));
  introTimers = [];
}

function safePlay(audio) {
  audio.pause();
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

function stopAllSounds() {
  [fightSound, beepSound, endSound].forEach((audio) => {
    audio.pause();
    audio.currentTime = 0;
  });
}

async function ensureFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    }
  } catch (error) {
    console.error("Erro ao ativar tela cheia:", error);
  }
}

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch (error) {
    console.error("Erro ao alternar tela cheia:", error);
  }
}

function finishTimer() {
  isRunning = false;
  isIntroRunning = false;
  stopAnimationLoop();

  remainingMs = 0;
  render();

  if (!hasFinished) {
    hasFinished = true;
    statusEl.textContent = "Tempo encerrado";
    safePlay(endSound);
  }

  updateInputsState();
}

function tick() {
  if (!isRunning) return;

  remainingMs = Math.max(0, endTimestamp - performance.now());
  const secondsLeft = Math.ceil(remainingMs / 1000);

  if (secondsLeft <= 10 && secondsLeft > 0 && lastBeepSecond !== secondsLeft) {
    lastBeepSecond = secondsLeft;
    statusEl.textContent = `Faltam ${secondsLeft} segundos`;
    safePlay(beepSound);
  }

  render();

  if (remainingMs <= 0) {
    finishTimer();
    return;
  }

  animationFrameId = requestAnimationFrame(tick);
}

function startMainTimer() {
  if (remainingMs <= 0) {
    syncDurationFromInputs();
  }

  isRunning = true;
  isIntroRunning = false;
  hasFinished = false;
  lastBeepSecond = null;

  enterRunningMode();

  endTimestamp = performance.now() + remainingMs;
  statusEl.textContent = "Valendo";

  stopAnimationLoop();
  animationFrameId = requestAnimationFrame(tick);
}

async function startWithIntro() {
  if (isRunning || isIntroRunning) return;

  syncDurationFromInputs();

  if (totalDurationMs <= 0) {
    statusEl.textContent = "Defina um tempo maior que zero";
    return;
  }

  await ensureFullscreen();

  const delay = clamp(parseInt(delayInput.value || "3", 10), 0, 10);
  delayInput.value = delay;

  clearIntroTimers();
  stopAllSounds();

  isIntroRunning = true;
  enterRunningMode();

  if (delay === 0) {
    statusEl.textContent = "FIGHT!";
    safePlay(fightSound);

    const startTimeout = setTimeout(() => {
      startMainTimer();
    }, 500);

    introTimers.push(startTimeout);
    return;
  }

  for (let i = delay; i >= 1; i--) {
    const timeoutId = setTimeout(() => {
      statusEl.textContent = `${i}`;
    }, (delay - i) * 1000);

    introTimers.push(timeoutId);
  }

  const fightTimeout = setTimeout(() => {
    statusEl.textContent = "FIGHT!";
    safePlay(fightSound);

    const startTimeout = setTimeout(() => {
      startMainTimer();
    }, 500);

    introTimers.push(startTimeout);
  }, delay * 1000);

  introTimers.push(fightTimeout);
}

function pauseTimer() {
  if (isIntroRunning) {
    isIntroRunning = false;
    clearIntroTimers();
    statusEl.textContent = "Largada pausada";
    leaveRunningMode();
    return;
  }

  if (!isRunning) return;

  isRunning = false;
  remainingMs = Math.max(0, endTimestamp - performance.now());

  stopAnimationLoop();
  render();

  statusEl.textContent = "Pausado";
  leaveRunningMode();
}

function resetTimer() {
  isRunning = false;
  isIntroRunning = false;
  hasFinished = false;
  lastBeepSecond = null;

  clearIntroTimers();
  stopAnimationLoop();
  stopAllSounds();

  syncDurationFromInputs();
  statusEl.textContent = "Pronto para iniciar";
  leaveRunningMode();
}

minutesInput.addEventListener("input", () => {
  if (!isRunning && !isIntroRunning) syncDurationFromInputs();
});

secondsInput.addEventListener("input", () => {
  if (!isRunning && !isIntroRunning) syncDurationFromInputs();
});

delayInput.addEventListener("input", () => {
  const delay = clamp(parseInt(delayInput.value || "0", 10), 0, 10);
  delayInput.value = delay;
});

startBtn.addEventListener("click", startWithIntro);
pauseBtn.addEventListener("click", pauseTimer);
resetBtn.addEventListener("click", resetTimer);
fullscreenBtn.addEventListener("click", toggleFullscreen);

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();

  if (event.code === "Space") {
    event.preventDefault();

    if (isRunning || isIntroRunning) {
      pauseTimer();
    } else {
      startWithIntro();
    }
  }

  if (key === "r") {
    resetTimer();
  }

  if (key === "f") {
    toggleFullscreen();
  }
});

syncDurationFromInputs();
leaveRunningMode();