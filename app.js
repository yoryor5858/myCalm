/**
 * Inner Atlas — immersive static prototype
 * 화면 전환, 장소 테마, 기억, 앰비언트 연결을 담당한다.
 */

const STORAGE_KEY = "innerAtlas.memories";

/* ===== 장면 데이터 (docs/SCENES.md 와 동일) ===== */
const places = [
  {
    id: "rain-eaves",
    moodLabel: "Rain",
    name: "비 오는 처마",
    line: "빗줄기가 처마 끝에서 멀어집니다.",
    atmosphere: "rain",
    mapX: 22,
    mapY: 52,
    visited: false,
    visitCount: 0
  },
  {
    id: "misty-forest",
    moodLabel: "Forest",
    name: "안개 숲",
    line: "잎 사이로 빛이 천천히 내려앉습니다.",
    atmosphere: "forest",
    mapX: 28,
    mapY: 32,
    visited: false,
    visitCount: 0
  },
  {
    id: "open-ocean",
    moodLabel: "Ocean",
    name: "먼 바다",
    line: "물결 위에 하늘이 고요히 머뭅니다.",
    atmosphere: "ocean",
    mapX: 62,
    mapY: 28,
    visited: false,
    visitCount: 0
  },
  {
    id: "cabin-fire",
    moodLabel: "Fireplace",
    name: "오두막 난로",
    line: "불꽃이 숨을 고르듯 흔들립니다.",
    atmosphere: "fireplace",
    mapX: 72,
    mapY: 55,
    visited: false,
    visitCount: 0
  },
  {
    id: "night-sky",
    moodLabel: "Night",
    name: "별이 있는 밤",
    line: "어두운 하늘이 천천히 깜빡입니다.",
    atmosphere: "night",
    mapX: 35,
    mapY: 68,
    visited: false,
    visitCount: 0
  },
  {
    id: "train-window",
    moodLabel: "Journey",
    name: "기차 창가",
    line: "창밖의 풍경이 천천히 흘러갑니다.",
    atmosphere: "journey",
    mapX: 48,
    mapY: 48,
    visited: false,
    visitCount: 0
  }
];

/** 검색어 → 장소 id (단순 키워드 매칭) */
const needKeywords = [
  { keys: ["잠", "수면", "sleep", "피곤"], placeId: "rain-eaves" },
  { keys: ["숨", "답답", "overwhelmed", "막혀"], placeId: "cabin-fire" },
  { keys: ["조용", "고요", "quiet", "평화"], placeId: "misty-forest" },
  { keys: ["바다", "ocean", "물"], placeId: "open-ocean" },
  { keys: ["밤", "별", "night"], placeId: "night-sky" },
  { keys: ["여행", "기차", "journey", "떠나"], placeId: "train-window" },
  { keys: ["비", "rain"], placeId: "rain-eaves" },
  { keys: ["숲", "forest"], placeId: "misty-forest" },
  { keys: ["난로", "따뜻", "fire"], placeId: "cabin-fire" }
];

/** 현재 선택된 장소 */
let currentPlace = null;

/** 도착 연출 타이머 */
let arriveTimer = null;

/** 화면 요소 모음 */
const screens = {
  start: document.getElementById("screen-start"),
  home: document.getElementById("screen-home"),
  recommend: document.getElementById("screen-recommend"),
  scene: document.getElementById("screen-scene"),
  map: document.getElementById("screen-map"),
  profile: document.getElementById("screen-profile")
};

/* ===== 초기화 ===== */

/** 앱을 시작한다. */
function initApp() {
  try {
    loadMemories();
    loadSoundPreference();
    wakeWorld(document.querySelector("#screen-start .world"));
    wakeWorld(document.getElementById("home-world"));
    renderMoodButtons();
    renderMapSpots();
    renderProfile();
    bindNavigation();
    bindNeedChips();
    bindNeedSearch();
    bindKeyboardShortcuts();
    bindSoundToggle();
    showScreen("start");
  } catch (error) {
    console.error("앱 초기화 중 오류:", error);
  }
}

/* ===== 기억 저장 (localStorage) ===== */

/** 저장된 방문 기억을 불러온다. */
function loadMemories() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;

    const data = JSON.parse(raw);
    places.forEach(function (place) {
      const memory = data[place.id];
      if (!memory) return;
      place.visitCount = Number(memory.visitCount) || 0;
      place.visited = place.visitCount > 0;
    });
  } catch (error) {
    console.warn("기억을 불러오지 못했습니다:", error);
  }
}

/** 현재 방문 기억을 저장한다. */
function saveMemories() {
  try {
    const data = {};
    places.forEach(function (place) {
      if (place.visitCount > 0) {
        data[place.id] = {
          visitCount: place.visitCount,
          moodLabel: place.moodLabel,
          name: place.name
        };
      }
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn("기억을 저장하지 못했습니다:", error);
  }
}

/** 방문한 장소 개수를 센다. */
function countVisitedPlaces() {
  let count = 0;
  places.forEach(function (place) {
    if (place.visited) count += 1;
  });
  return count;
}

/** 세계 레이어에 생명(애니메이션)을 켠다. */
function wakeWorld(worldEl) {
  if (!worldEl) return;
  worldEl.classList.add("is-alive");
}

/** 장소에 맞는 분위기 세계를 적용한다. */
function applyAtmosphere(worldEl, place) {
  if (!worldEl || !place) return;
  worldEl.setAttribute("data-atmosphere", place.atmosphere);
  worldEl.classList.remove("is-alive");
  void worldEl.offsetWidth;
  worldEl.classList.add("is-alive");
}

/** 홈의 분위기 버튼 6개를 만든다. */
function renderMoodButtons() {
  const list = document.getElementById("mood-list");
  if (!list) return;

  list.innerHTML = "";

  places.forEach(function (place) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mood-btn";
    button.textContent = place.moodLabel;
    button.setAttribute("role", "listitem");
    button.setAttribute("aria-label", place.moodLabel + ", " + place.name);
    button.addEventListener("click", function () {
      selectMood(place.id);
    });
    list.appendChild(button);
  });
}

/** 짧은 니즈 문장을 분위기로 연결한다. */
function bindNeedChips() {
  document.querySelectorAll("[data-need]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      const placeId = chip.getAttribute("data-need");
      selectMood(placeId);
    });
  });
}

/** 검색창 제출을 단순 키워드로 장면에 연결한다. */
function bindNeedSearch() {
  const form = document.getElementById("need-search");
  if (!form) return;

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const input = document.getElementById("need-input");
    const query = input ? input.value : "";
    const placeId = matchNeedToPlace(query);
    selectMood(placeId || "misty-forest");
  });
}

/** 검색어에서 장소 id를 찾는다. */
function matchNeedToPlace(query) {
  const text = String(query || "").trim().toLowerCase();
  if (!text) return null;

  for (let i = 0; i < needKeywords.length; i++) {
    const entry = needKeywords[i];
    for (let j = 0; j < entry.keys.length; j++) {
      if (text.indexOf(entry.keys[j].toLowerCase()) !== -1) {
        return entry.placeId;
      }
    }
  }
  return null;
}

/* ===== 지도 / Fog of War ===== */

/** 가상 지도에 장소 지점 6개를 배치한다. */
function renderMapSpots() {
  const map = document.getElementById("atlas-map");
  if (!map) return;

  const fog = map.querySelector(".atlas-fog");
  map.innerHTML = "";
  if (fog) {
    map.appendChild(fog);
  } else {
    const newFog = document.createElement("div");
    newFog.className = "atlas-fog";
    newFog.setAttribute("aria-hidden", "true");
    map.appendChild(newFog);
  }

  places.forEach(function (place) {
    const spot = document.createElement("button");
    spot.type = "button";
    spot.className = "map-spot";
    spot.dataset.placeId = place.id;
    spot.style.left = place.mapX + "%";
    spot.style.top = place.mapY + "%";

    const label = document.createElement("span");
    label.className = "map-spot__label";
    spot.appendChild(label);

    const count = document.createElement("span");
    count.className = "map-spot__count";
    spot.appendChild(count);

    spot.addEventListener("click", function () {
      if (!place.visited) return;
      reopenPlace(place.id);
    });

    map.appendChild(spot);
  });

  updateMapSpots();
}

/** 방문 여부에 맞게 지도 밝기와 Memory Pin을 갱신한다. */
function updateMapSpots() {
  const map = document.getElementById("atlas-map");
  const visitedCount = countVisitedPlaces();

  places.forEach(function (place) {
    const spot = document.querySelector('.map-spot[data-place-id="' + place.id + '"]');
    if (!spot) return;

    const label = spot.querySelector(".map-spot__label");
    const count = spot.querySelector(".map-spot__count");

    if (place.visited) {
      spot.classList.add("is-visited");
      spot.tabIndex = 0;
      spot.setAttribute(
        "aria-label",
        place.name + ", " + place.moodLabel + ", " + place.visitCount + "번 방문"
      );
      if (label) label.textContent = place.name;
      if (count) count.textContent = String(place.visitCount);
    } else {
      spot.classList.remove("is-visited");
      spot.tabIndex = -1;
      spot.setAttribute("aria-label", "아직 어두운 곳");
      if (label) label.textContent = "";
      if (count) count.textContent = "";
    }
  });

  if (map) {
    map.classList.toggle("has-visits", visitedCount > 0);
    map.style.setProperty("--fog-strength", String(Math.max(0.25, 1 - visitedCount * 0.12)));
  }

  updateMapHeader(visitedCount);
}

/** 지도 제목을 방문 상태에 맞게 바꾼다. */
function updateMapHeader(visitedCount) {
  const title = document.getElementById("map-title");
  const hint = document.getElementById("map-hint");

  if (!title || !hint) return;

  if (visitedCount <= 0) {
    title.textContent = "아직 어두운 세계";
    hint.textContent = "방문한 곳만 천천히 밝아집니다";
    return;
  }

  if (visitedCount >= places.length) {
    title.textContent = "열린 세계";
    hint.textContent = "모든 장소에 기억이 남았습니다";
    return;
  }

  title.textContent = "기억이 열리는 세계";
  hint.textContent = visitedCount + "곳이 밝아졌습니다";
}

/* ===== Profile / Memory list ===== */

/** 기억 화면을 채운다. */
function renderProfile() {
  const list = document.getElementById("memory-list");
  const summary = document.getElementById("profile-summary");
  if (!list || !summary) return;

  list.innerHTML = "";

  const memories = places.filter(function (place) {
    return place.visited;
  });

  if (memories.length === 0) {
    summary.textContent = "아직 방문한 곳이 없습니다";
    const empty = document.createElement("p");
    empty.className = "memory-empty";
    empty.textContent = "장면을 다녀오면 여기에 남습니다";
    list.appendChild(empty);
    return;
  }

  summary.textContent = memories.length + "곳의 기억이 있습니다";

  memories
    .slice()
    .sort(function (a, b) {
      return b.visitCount - a.visitCount;
    })
    .forEach(function (place) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "memory-pin";
      item.setAttribute(
        "aria-label",
        place.name + ", " + place.moodLabel + ", " + place.visitCount + "번"
      );
      item.innerHTML =
        '<span class="memory-pin__mood">' +
        place.moodLabel +
        "</span>" +
        '<span class="memory-pin__name">' +
        place.name +
        "</span>" +
        '<span class="memory-pin__count">' +
        place.visitCount +
        "번 방문</span>";

      item.addEventListener("click", function () {
        reopenPlace(place.id);
      });

      list.appendChild(item);
    });
}

/** 이미 방문한 장소로 다시 들어간다. */
function reopenPlace(placeId) {
  const place = findPlace(placeId);
  if (!place || !place.visited) return;

  currentPlace = place;
  fillSceneScreen(place);
  markVisited(place.id);
  showScreen("scene");
  playArrival();
}

/** data-go 버튼에 화면 이동을 연결한다. */
function bindNavigation() {
  document.querySelectorAll("[data-go]").forEach(function (button) {
    button.addEventListener("click", function () {
      const target = button.getAttribute("data-go");
      if (target === "scene") {
        enterScene();
        return;
      }
      showScreen(target);
    });
  });
}

/* ===== 화면 전환 ===== */

/** 지정한 화면만 보이게 한다. */
function showScreen(screenId) {
  const next = screens[screenId];
  if (!next) {
    console.warn("알 수 없는 화면:", screenId);
    return;
  }

  clearArriveTimer();

  Object.keys(screens).forEach(function (id) {
    const screen = screens[id];
    if (!screen) return;
    const isActive = id === screenId;
    screen.classList.toggle("is-active", isActive);
    screen.classList.remove("is-arriving");
    if (isActive) {
      screen.removeAttribute("hidden");
      screen.removeAttribute("aria-hidden");
    } else {
      screen.setAttribute("hidden", "");
      screen.setAttribute("aria-hidden", "true");
    }
  });

  if (screenId === "map") {
    updateMapSpots();
  }

  if (screenId === "profile") {
    renderProfile();
  }

  // 장면을 떠나면 소리를 멈춘다. 추천 화면은 아주 작게 미리 듣는다.
  if (screenId === "scene" && currentPlace) {
    if (currentPlace.atmosphere === "journey") {
      playAmbient("journey", { level: 0.2, mediaLevel: 0.5 });
    } else {
      playAmbient(currentPlace.atmosphere, { level: 0.24 });
    }
  } else if (screenId === "recommend" && currentPlace) {
    if (currentPlace.atmosphere === "journey") {
      playAmbient("journey", { level: 0.12, mediaLevel: 0.25 });
    } else {
      playAmbient(currentPlace.atmosphere, { level: 0.08 });
    }
  } else {
    stopAmbient();
  }

  if (screenId !== "scene") {
    const hud = document.getElementById("scene-hud");
    if (hud) {
      hud.classList.remove("is-visible");
    }
  }

  focusFirstControl(next);
}

/** 전환 후 화면의 주요 조작 요소로 포커스를 옮긴다. */
function focusFirstControl(screen) {
  window.setTimeout(function () {
    const preferred =
      screen.querySelector(".btn--glass") ||
      screen.querySelector(".need-input") ||
      screen.querySelector(".screen-nav .btn") ||
      screen.querySelector(".memory-pin") ||
      screen.querySelector("button, [href], input");

    if (preferred) {
      preferred.focus();
    }
  }, 80);
}

/** Escape로 한 단계 뒤로 이동한다. */
function bindKeyboardShortcuts() {
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;

    const activeId = getActiveScreenId();
    if (activeId === "scene" || activeId === "recommend") {
      showScreen("home");
      return;
    }
    if (activeId === "map" || activeId === "profile") {
      showScreen("home");
      return;
    }
  });
}

/** 현재 활성 화면 id를 반환한다. */
function getActiveScreenId() {
  const ids = Object.keys(screens);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (screens[id] && screens[id].classList.contains("is-active")) {
      return id;
    }
  }
  return null;
}

/** 도착 연출 타이머를 정리한다. */
function clearArriveTimer() {
  if (arriveTimer) {
    window.clearTimeout(arriveTimer);
    arriveTimer = null;
  }
}

/* ===== 분위기 → 추천 → 장면 ===== */

/** 분위기를 고르면 추천 화면으로 이동한다. */
function selectMood(placeId) {
  const place = findPlace(placeId);
  if (!place) return;

  currentPlace = place;
  ensureAudioContext();
  fillRecommendScreen(place);
  showScreen("recommend");

  const homeWorld = document.getElementById("home-world");
  if (homeWorld) {
    applyAtmosphere(homeWorld, place);
  }
}

/** 추천 화면에 장소 분위기와 문구를 채운다. */
function fillRecommendScreen(place) {
  const world = document.getElementById("recommend-world");
  const nameEl = document.getElementById("recommend-name");
  const lineEl = document.getElementById("recommend-line");
  const card = document.getElementById("invite-card");

  applyAtmosphere(world, place);

  if (nameEl) nameEl.textContent = place.name;
  if (lineEl) lineEl.textContent = place.line;

  if (card) {
    card.classList.remove("is-shown");
    void card.offsetWidth;
    card.classList.add("is-shown");
  }
}

/** 장면으로 들어가고 도착 연출을 시작한다. */
function enterScene() {
  if (!currentPlace) {
    console.warn("선택된 장소가 없습니다.");
    showScreen("home");
    return;
  }

  fillSceneScreen(currentPlace);
  markVisited(currentPlace.id);
  showScreen("scene");
  playArrival();
}

/** 장면 세계에 도착 연출을 적용한다. */
function fillSceneScreen(place) {
  const world = document.getElementById("scene-world");
  const nameEl = document.getElementById("scene-name");
  const lineEl = document.getElementById("scene-line");
  const moodEl = document.getElementById("scene-mood");
  const hud = document.getElementById("scene-hud");

  applyAtmosphere(world, place);

  if (nameEl) nameEl.textContent = place.name;
  if (lineEl) lineEl.textContent = place.line;
  if (moodEl) moodEl.textContent = place.moodLabel;
  if (hud) hud.classList.remove("is-visible");
}

/** 도착 후 UI를 천천히 드러낸다. */
function playArrival() {
  const scene = screens.scene;
  const hud = document.getElementById("scene-hud");
  if (!scene) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduceMotion) {
    if (hud) hud.classList.add("is-visible");
    return;
  }

  scene.classList.add("is-arriving");
  clearArriveTimer();
  arriveTimer = window.setTimeout(function () {
    if (hud) hud.classList.add("is-visible");
    scene.classList.remove("is-arriving");
  }, 1400);
}

/** 장소를 방문 기억으로 남기고 저장한다. */
function markVisited(placeId) {
  const place = findPlace(placeId);
  if (!place) return;

  place.visited = true;
  place.visitCount += 1;
  saveMemories();
  updateMapSpots();
  renderProfile();
}

/** id로 장소를 찾는다. */
function findPlace(placeId) {
  for (let i = 0; i < places.length; i++) {
    if (places[i].id === placeId) {
      return places[i];
    }
  }
  return null;
}

/* ===== 시작 ===== */
document.addEventListener("DOMContentLoaded", initApp);
