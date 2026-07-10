/**
 * Inner Atlas — 장소별 앰비언트 사운드
 * 기본은 Web Audio 합성, Journey는 assets 음원을 사용한다.
 */

const SOUND_MUTE_KEY = "innerAtlas.soundMuted";
const JOURNEY_AUDIO_SRC = "assets/journey-train.mp3";
const JOURNEY_LOOP_SECONDS = 22;
const JOURNEY_VOLUME = 0.5;

/** 오디오 엔진 상태 */
const ambientState = {
  context: null,
  master: null,
  nodes: [],
  timers: [],
  mediaElement: null,
  mediaVolume: JOURNEY_VOLUME,
  atmosphere: null,
  muted: false,
  targetGain: 0.22
};

/** 음소거 설정을 불러온다. */
function loadSoundPreference() {
  try {
    ambientState.muted = window.localStorage.getItem(SOUND_MUTE_KEY) === "1";
  } catch (error) {
    ambientState.muted = false;
  }
  updateSoundToggleUi();
}

/** 음소거 설정을 저장한다. */
function saveSoundPreference() {
  try {
    window.localStorage.setItem(SOUND_MUTE_KEY, ambientState.muted ? "1" : "0");
  } catch (error) {
    // 저장 실패해도 앱은 계속 동작한다.
  }
}

/** AudioContext를 준비한다. (브라우저 자동재생 정책 대응) */
function ensureAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    console.warn("이 브라우저는 Web Audio를 지원하지 않습니다.");
    return null;
  }

  if (!ambientState.context) {
    ambientState.context = new AudioCtx();
    ambientState.master = ambientState.context.createGain();
    ambientState.master.gain.value = 0;
    ambientState.master.connect(ambientState.context.destination);
  }

  if (ambientState.context.state === "suspended") {
    ambientState.context.resume().catch(function () {
      // 사용자가 아직 상호작용하지 않은 경우일 수 있다.
    });
  }

  return ambientState.context;
}

/** 화이트 노이즈 버퍼를 만든다. */
function createNoiseBuffer(context, seconds) {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  return buffer;
}

/** 노이즈 소스를 시작한다. */
function startNoiseSource(context, buffer) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start();
  ambientState.nodes.push(source);
  return source;
}

/** 게인을 부드럽게 바꾼다. */
function rampGain(gainNode, value, seconds) {
  const now = ambientState.context.currentTime;
  gainNode.gain.cancelScheduledValues(now);
  gainNode.gain.setValueAtTime(gainNode.gain.value, now);
  gainNode.gain.linearRampToValueAtTime(value, now + seconds);
}

/** 마스터 볼륨을 목표치로 올린다. */
function fadeMasterIn(level) {
  if (ambientState.master) {
    const target = ambientState.muted ? 0 : level;
    rampGain(ambientState.master, target, 1.2);
  }
  fadeMediaVolume(ambientState.muted ? 0 : ambientState.mediaVolume, 1.2);
}

/** 마스터 볼륨을 내린다. */
function fadeMasterOut(done) {
  if (ambientState.master && ambientState.context) {
    rampGain(ambientState.master, 0, 0.7);
  }
  fadeMediaVolume(0, 0.7);

  window.setTimeout(function () {
    if (done) done();
  }, 750);
}

/** HTML 오디오 볼륨을 부드럽게 바꾼다. */
function fadeMediaVolume(target, seconds) {
  const audio = ambientState.mediaElement;
  if (!audio) return;

  const start = audio.volume;
  const diff = target - start;
  if (Math.abs(diff) < 0.001) {
    audio.volume = target;
    return;
  }

  const steps = Math.max(1, Math.floor(seconds * 20));
  let step = 0;
  const timer = window.setInterval(function () {
    step += 1;
    audio.volume = Math.max(0, Math.min(1, start + (diff * step) / steps));
    if (step >= steps) {
      window.clearInterval(timer);
    }
  }, 50);
  ambientState.timers.push(timer);
}

/** 현재 재생 중인 노드를 모두 멈춘다. */
function clearAmbientNodes() {
  ambientState.timers.forEach(function (id) {
    window.clearInterval(id);
    window.clearTimeout(id);
  });
  ambientState.timers = [];

  if (ambientState.mediaElement) {
    try {
      ambientState.mediaElement.pause();
      ambientState.mediaElement.removeAttribute("src");
      ambientState.mediaElement.load();
    } catch (error) {
      // 이미 정리된 요소일 수 있다.
    }
    ambientState.mediaElement = null;
  }

  ambientState.nodes.forEach(function (node) {
    try {
      if (node.stop) node.stop();
      if (node.disconnect) node.disconnect();
    } catch (error) {
      // 이미 멈춘 노드일 수 있다.
    }
  });
  ambientState.nodes = [];
  ambientState.atmosphere = null;
}

/** 장소 분위기에 맞는 앰비언트를 재생한다. */
function playAmbient(atmosphere, options) {
  const settings = options || {};
  const level = typeof settings.level === "number" ? settings.level : ambientState.targetGain;
  const mediaLevel =
    typeof settings.mediaLevel === "number" ? settings.mediaLevel : JOURNEY_VOLUME;
  const context = ensureAudioContext();
  if (!context || !ambientState.master) return;

  ambientState.mediaVolume = mediaLevel;

  if (ambientState.atmosphere === atmosphere && (ambientState.nodes.length > 0 || ambientState.mediaElement)) {
    fadeMasterIn(level);
    return;
  }

  stopAmbient(function () {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    ambientState.atmosphere = atmosphere;
    ambientState.master.gain.value = 0;

    if (atmosphere === "rain") buildRainAmbient(ctx);
    else if (atmosphere === "forest") buildForestAmbient(ctx);
    else if (atmosphere === "ocean") buildOceanAmbient(ctx);
    else if (atmosphere === "fireplace") buildFireplaceAmbient(ctx);
    else if (atmosphere === "night") buildNightAmbient(ctx);
    else if (atmosphere === "journey") buildJourneyAmbient(ctx);
    else buildForestAmbient(ctx);

    fadeMasterIn(level);
  });
}

/** 앰비언트를 멈춘다. */
function stopAmbient(done) {
  const hasSound = ambientState.nodes.length > 0 || ambientState.mediaElement;
  if (!hasSound) {
    clearAmbientNodes();
    if (done) done();
    return;
  }

  fadeMasterOut(function () {
    clearAmbientNodes();
    if (done) done();
  });
}

/** 음소거를 토글한다. */
function toggleAmbientMute() {
  ambientState.muted = !ambientState.muted;
  saveSoundPreference();
  updateSoundToggleUi();

  if (ambientState.atmosphere) {
    const masterLevel = ambientState.muted ? 0 : ambientState.targetGain;
    if (ambientState.master) {
      rampGain(ambientState.master, masterLevel, 0.35);
    }
    fadeMediaVolume(ambientState.muted ? 0 : ambientState.mediaVolume, 0.35);
  }
}

/** 음소거 버튼 문구를 갱신한다. */
function updateSoundToggleUi() {
  const button = document.getElementById("sound-toggle");
  if (!button) return;

  button.textContent = ambientState.muted ? "소리 켜기" : "소리 끄기";
  button.setAttribute("aria-pressed", ambientState.muted ? "true" : "false");
}

/** 음소거 버튼을 연결한다. */
function bindSoundToggle() {
  const button = document.getElementById("sound-toggle");
  if (!button) return;

  button.addEventListener("click", function () {
    ensureAudioContext();
    toggleAmbientMute();
  });
}

/* ===== 장소별 사운드 설계 ===== */

/** 비: 고역 노이즈 + 부드러운 필터 */
function buildRainAmbient(context) {
  const noise = startNoiseSource(context, createNoiseBuffer(context, 2));
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1400;
  filter.Q.value = 0.7;

  const gain = context.createGain();
  gain.gain.value = 0.55;

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ambientState.master);
  ambientState.nodes.push(filter, gain);

  // 가끔 떨어지는 물방울 느낌
  const dripTimer = window.setInterval(function () {
    if (ambientState.atmosphere !== "rain" || ambientState.muted) return;
    playSoftBlip(context, 900 + Math.random() * 500, 0.03, 0.12);
  }, 1800);
  ambientState.timers.push(dripTimer);
}

/** 숲: 낮은 바람 + 희미한 고음 */
function buildForestAmbient(context) {
  const noise = startNoiseSource(context, createNoiseBuffer(context, 2));
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 600;

  const gain = context.createGain();
  gain.gain.value = 0.28;

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ambientState.master);
  ambientState.nodes.push(filter, gain);

  const drone = context.createOscillator();
  drone.type = "sine";
  drone.frequency.value = 110;
  const droneGain = context.createGain();
  droneGain.gain.value = 0.03;
  drone.connect(droneGain);
  droneGain.connect(ambientState.master);
  drone.start();
  ambientState.nodes.push(drone, droneGain);
}

/** 바다: 물결처럼 출렁이는 저역 노이즈 */
function buildOceanAmbient(context) {
  const noise = startNoiseSource(context, createNoiseBuffer(context, 3));
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;

  const gain = context.createGain();
  gain.gain.value = 0.2;

  const lfo = context.createOscillator();
  lfo.type = "sine";
  lfo.frequency.value = 0.08;
  const lfoGain = context.createGain();
  lfoGain.gain.value = 0.15;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  lfo.start();

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ambientState.master);
  ambientState.nodes.push(filter, gain, lfo, lfoGain);
}

/** 난로: 타닥거리는 노이즈 버스트 */
function buildFireplaceAmbient(context) {
  const noise = startNoiseSource(context, createNoiseBuffer(context, 1));
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 800;
  filter.Q.value = 1.2;

  const gain = context.createGain();
  gain.gain.value = 0.18;

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ambientState.master);
  ambientState.nodes.push(filter, gain);

  const crackleTimer = window.setInterval(function () {
    if (ambientState.atmosphere !== "fireplace" || ambientState.muted) return;
    playCrackle(context);
  }, 420);
  ambientState.timers.push(crackleTimer);
}

/** 밤: 고요한 드론 + 별이 반짝이는 소리 */
function buildNightAmbient(context) {
  const drone = context.createOscillator();
  drone.type = "sine";
  drone.frequency.value = 58;
  const droneGain = context.createGain();
  droneGain.gain.value = 0.035;
  drone.connect(droneGain);
  droneGain.connect(ambientState.master);
  drone.start();
  ambientState.nodes.push(drone, droneGain);

  // 가까운 별: 자주 반짝임
  const nearStarTimer = window.setInterval(function () {
    if (ambientState.atmosphere !== "night" || ambientState.muted) return;
    playStarTwinkle(context, 1600 + Math.random() * 1400, 0.035 + Math.random() * 0.025);
  }, 900 + Math.random() * 700);
  ambientState.timers.push(nearStarTimer);

  // 먼 별: 더 높고 희미하게
  const farStarTimer = window.setInterval(function () {
    if (ambientState.atmosphere !== "night" || ambientState.muted) return;
    playStarTwinkle(context, 2800 + Math.random() * 1600, 0.015 + Math.random() * 0.015);
  }, 1600 + Math.random() * 1200);
  ambientState.timers.push(farStarTimer);

  // 첫 별빛도 바로 들리게
  playStarTwinkle(context, 2100, 0.04);
}

/** 여행: 실제 기차 객실 음원 (짧게 루프) */
function buildJourneyAmbient(context) {
  const started = startJourneySample(context);
  if (!started) {
    buildJourneyFallback(context);
  }
}

/** Journey mp3를 스피커로 직접 재생한다. (file://에서도 잘 들리게) */
function startJourneySample(context) {
  try {
    const audio = new Audio(JOURNEY_AUDIO_SRC);
    audio.preload = "auto";
    audio.loop = false;
    audio.volume = 0;

    audio.addEventListener("timeupdate", function () {
      if (audio.currentTime >= JOURNEY_LOOP_SECONDS) {
        audio.currentTime = 0.2;
      }
    });

    audio.addEventListener("ended", function () {
      audio.currentTime = 0.2;
      audio.play().catch(function () {});
    });

    audio.addEventListener("error", function () {
      console.warn("기차 음원을 불러오지 못해 합성 사운드로 대체합니다.");
      clearAmbientNodes();
      ambientState.atmosphere = "journey";
      buildJourneyFallback(context);
      fadeMasterIn(0.35);
    });

    ambientState.mediaElement = audio;

    audio.play()
      .then(function () {
        fadeMediaVolume(ambientState.muted ? 0 : ambientState.mediaVolume, 0.8);
      })
      .catch(function (error) {
        console.warn("기차 음원 재생 실패:", error);
        clearAmbientNodes();
        ambientState.atmosphere = "journey";
        buildJourneyFallback(context);
        fadeMasterIn(0.35);
      });

    return true;
  } catch (error) {
    console.warn("기차 음원 연결 실패:", error);
    return false;
  }
}

/** 음원 실패 시 쓰는 기차 합성 사운드 */
function buildJourneyFallback(context) {
  const rumbleNoise = startNoiseSource(context, createNoiseBuffer(context, 2));
  const rumbleFilter = context.createBiquadFilter();
  rumbleFilter.type = "lowpass";
  rumbleFilter.frequency.value = 140;
  const rumbleGain = context.createGain();
  rumbleGain.gain.value = 0.2;
  rumbleNoise.connect(rumbleFilter);
  rumbleFilter.connect(rumbleGain);
  rumbleGain.connect(ambientState.master);
  ambientState.nodes.push(rumbleFilter, rumbleGain);

  const railNoise = startNoiseSource(context, createNoiseBuffer(context, 1.5));
  const railFilter = context.createBiquadFilter();
  railFilter.type = "bandpass";
  railFilter.frequency.value = 520;
  railFilter.Q.value = 0.8;
  const railGain = context.createGain();
  railGain.gain.value = 0.08;
  railNoise.connect(railFilter);
  railFilter.connect(railGain);
  railGain.connect(ambientState.master);
  ambientState.nodes.push(railFilter, railGain);

  const wheelTimer = window.setInterval(function () {
    if (ambientState.atmosphere !== "journey" || ambientState.muted) return;
    playTrainClack(context);
  }, 280);
  ambientState.timers.push(wheelTimer);

  playTrainClack(context);
}

/** 별이 반짝이는 소리 (짧게 빛났다가 사라짐) */
function playStarTwinkle(context, frequency, volume) {
  const now = context.currentTime;
  const osc = context.createOscillator();
  const shimmer = context.createOscillator();
  const gain = context.createGain();
  const shimmerGain = context.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(frequency, now);
  osc.frequency.linearRampToValueAtTime(frequency * 1.04, now + 0.18);

  shimmer.type = "triangle";
  shimmer.frequency.value = frequency * 2.01;
  shimmerGain.gain.value = volume * 0.35;

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.04);
  gain.gain.linearRampToValueAtTime(volume * 0.55, now + 0.12);
  gain.gain.linearRampToValueAtTime(volume * 0.9, now + 0.2);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

  osc.connect(gain);
  shimmer.connect(shimmerGain);
  shimmerGain.connect(gain);
  gain.connect(ambientState.master);

  osc.start(now);
  shimmer.start(now);
  osc.stop(now + 0.6);
  shimmer.stop(now + 0.6);
}

/** 기차 차륜 덜컹 소리 */
function playTrainClack(context) {
  const now = context.currentTime;

  // 첫 번째 덜컹
  playClackHit(context, now, 0.07);
  // 바로 이어지는 두 번째 덜컹 (한 쌍)
  playClackHit(context, now + 0.07, 0.05);
}

/** 차륜 한 번의 충격음 */
function playClackHit(context, when, volume) {
  const buffer = createNoiseBuffer(context, 0.05);
  const source = context.createBufferSource();
  source.buffer = buffer;

  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 240 + Math.random() * 80;
  filter.Q.value = 2.5;

  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(volume, when + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);

  const thump = context.createOscillator();
  thump.type = "sine";
  thump.frequency.value = 90;
  const thumpGain = context.createGain();
  thumpGain.gain.setValueAtTime(0.0001, when);
  thumpGain.gain.linearRampToValueAtTime(volume * 0.45, when + 0.005);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.04);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ambientState.master);
  thump.connect(thumpGain);
  thumpGain.connect(ambientState.master);

  source.start(when);
  thump.start(when);
  thump.stop(when + 0.05);
}

/** 기차 기적 */
function playTrainWhistle(context) {
  const now = context.currentTime;
  const oscA = context.createOscillator();
  const oscB = context.createOscillator();
  const gain = context.createGain();

  oscA.type = "sawtooth";
  oscB.type = "sawtooth";
  oscA.frequency.setValueAtTime(420, now);
  oscB.frequency.setValueAtTime(630, now);
  oscA.frequency.linearRampToValueAtTime(390, now + 1.4);
  oscB.frequency.linearRampToValueAtTime(585, now + 1.4);

  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1200;

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.045, now + 0.15);
  gain.gain.linearRampToValueAtTime(0.035, now + 0.8);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);

  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(gain);
  gain.connect(ambientState.master);

  oscA.start(now);
  oscB.start(now);
  oscA.stop(now + 1.7);
  oscB.stop(now + 1.7);
}

/** 짧은 물방울 톤 */
function playSoftBlip(context, frequency, volume, duration) {
  const osc = context.createOscillator();
  const gain = context.createGain();
  const now = context.currentTime;

  osc.type = "sine";
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ambientState.master);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

/** 난로 타닥 소리 */
function playCrackle(context) {
  const buffer = createNoiseBuffer(context, 0.08);
  const source = context.createBufferSource();
  source.buffer = buffer;

  const filter = context.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 1800 + Math.random() * 1200;

  const gain = context.createGain();
  const now = context.currentTime;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.08 + Math.random() * 0.06, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ambientState.master);
  source.start(now);
}
