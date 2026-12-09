const categoryNames = {
  portrait: ["人物与佩戴", "Portrait & Styling"],
  product: ["产品与质感", "Still Life"],
  narrative: ["创意叙事", "Narrative"]
};

function categoryName(key) {
  return t(...categoryNames[key]);
}

function filmTitle(film) {
  return t(film.title, film.titleEn || film.title);
}

function filmSummary(film) {
  return t(film.summary, film.summaryEn || film.summary);
}

function playLabel(film) {
  return t(`播放《${film.title}》`, `Play ${filmTitle(film)}`);
}

const stage = document.querySelector("#stage");
const stageTitle = document.querySelector("#film-title");
const filmSpread = document.querySelector(".film-spread");
const titleMeasure = document.createElement("canvas").getContext("2d");
const stageCounter = document.querySelector("#current-count");
const transportName = document.querySelector("#transport-name");
const progress = document.querySelector("#stage-progress");
const stageFeature = document.querySelector("#stage-feature");
const stageFeatureImage = document.querySelector("#stage-feature-image");
const stageCollections = document.querySelector("#stage-collections");
const stageCollectionButtons = new Map();
const neighboringCards = [
  { button: document.querySelector("#rail-previous"), step: -1 },
  { button: document.querySelector("#rail-next"), step: 1 }
];
const previewButton = document.querySelector("#toggle-preview");
const focusButton = document.querySelector("#toggle-focus");
const stageLayers = Array.from(document.querySelectorAll(".stage-layer"), element => ({
  element,
  poster: element.querySelector("img"),
  video: element.querySelector("video"),
  id: null
}));

const indexDialog = document.querySelector("#work-index");
const indexContent = document.querySelector("#index-content");
const indexGrid = document.querySelector("#index-work-grid");
const indexFilters = document.querySelector("#index-filters");
const indexCount = document.querySelector("#index-count");
const indexView = document.querySelector("#index-view");
const aboutDialog = document.querySelector("#about");
const playerDialog = document.querySelector("#player");
const playerShell = playerDialog.querySelector(".player-shell");
const filmPlayer = document.querySelector("#film-player");
const playerTitle = document.querySelector("#player-title");
const playerCategory = document.querySelector("#player-category");
const playerSummary = document.querySelector("#player-summary");
const playerError = document.querySelector("#player-error");
const fileLink = document.querySelector("#file-link");
const playerSeek = document.querySelector("#player-seek");
const playerPlay = document.querySelector("#player-play");
const playerMute = document.querySelector("#player-mute");
const playerFit = document.querySelector("#player-fit");
const playerFullscreen = document.querySelector("#player-fullscreen");
const playerTime = document.querySelector("#player-time");
const playerBreakdown = document.querySelector("#player-breakdown");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const allPositions = selectedFilms.map((film, position) => position);
const progressButtons = new Map();
const filterButtons = new Map();

let position = 0;
let activeLayer = 0;
const reelRun = document.querySelector("#reel-run");
const reelDistance = reelRun.querySelector(".reel-distance");
const stageBody = document.querySelector(".stage-body");
const centerPreview = document.createElement("video");
centerPreview.className = "focus-preview";
centerPreview.muted = true;
centerPreview.playsInline = true;
centerPreview.loop = true;
centerPreview.preload = "none";
centerPreview.setAttribute("aria-hidden", "true");
stageFeatureImage.after(centerPreview);
let reelVisible = true;
let readingScroll = false;
let stageGroup = "all";
let stageOrder = [];
let indexFilter = "all";
let indexOrder = allPositions;
let playerClips = [];
let playerCursor = 0;
let playerCurrent = null;
let playerOrigin = null;
let playerMotion = null;
let playerClosing = false;
let previewEnabled = !reducedMotion.matches && !navigator.connection?.saveData;

function create(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function numberLabel(value) {
  return String(value).padStart(2, "0");
}

function durationLabel(film) {
  return timeLabel(Math.round(film.duration));
}

function timeLabel(seconds) {
  const whole = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
  return `${numberLabel(Math.floor(whole / 60))}:${numberLabel(whole % 60)}`;
}

function posterPath(film, hero = false) {
  return `assets/selected/${hero && film.id === "10" ? "hero" : film.id}.webp`;
}

function videoPath(film) {
  return `assets/selected/${film.id}.mp4`;
}

function orientation(film) {
  return film.height > film.width ? "portrait" : "landscape";
}

function anyDialogOpen() {
  return Boolean(document.querySelector("dialog[open]"));
}

function syncPreview() {
  const layer = stageLayers[activeLayer];
  previewButton.textContent = previewEnabled ? t("暂停预览", "Pause preview") : t("播放预览", "Play preview");

  if (!previewEnabled || anyDialogOpen() || document.hidden || !reelVisible) {
    centerPreview.pause();
    layer.video.pause();
    return;
  }

  if (layer.video.dataset.id !== layer.id) {
    layer.video.dataset.id = layer.id;
    layer.video.src = `assets/selected/preview/${layer.id}.mp4`;
  }
  layer.video.play().catch(() => {});
  if (centerPreview.dataset.id !== layer.id) {
    centerPreview.dataset.id = layer.id;
    centerPreview.classList.remove("is-playing");
    centerPreview.src = layer.video.src;
  }
  centerPreview.play().catch(() => {});
}

centerPreview.addEventListener("playing", () => centerPreview.classList.add("is-playing"));
centerPreview.addEventListener("error", () => centerPreview.classList.remove("is-playing"));

function scrollPitch() {
  return Math.max(1, reelDistance.offsetHeight / Math.max(1, stageOrder.length - 1));
}

function alignScroll(index) {
  const top = stageOrder.indexOf(index) * scrollPitch();
  if (!readingScroll && Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, behavior: "instant" });
}

function updateIndexSelection() {
  for (const button of indexGrid.querySelectorAll(".index-entry")) {
    if (Number(button.dataset.position) === position) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  }
}

function positionFromHash() {
  const match = /^#film-([0-9]{2})$/.exec(window.location.hash);
  return match ? selectedFilms.findIndex(film => film.id === match[1]) : -1;
}

function renderStage(nextPosition, initial = false, updateLocation = true) {
  const film = selectedFilms[nextPosition];
  if (!stageOrder.includes(nextPosition)) setStageGroup(film.category);
  if (!initial) alignScroll(nextPosition);
  if (!initial && nextPosition === position) {
    updateStageNavigation();
    return;
  }
  const original = stageLayers[activeLayer];
  const nextLayer = initial ? activeLayer : 1 - activeLayer;
  const layer = stageLayers[nextLayer];
  const path = posterPath(film, true);

  if (!initial) original.video.pause();
  activeLayer = nextLayer;
  position = nextPosition;
  layer.element.classList.remove("has-video");
  layer.id = film.id;
  layer.element.dataset.film = film.id;
  layer.element.dataset.orientation = orientation(film);
  layer.element.style.setProperty("--film-position", film.position);
  layer.element.style.setProperty("--film-still", `url("${path}")`);
  if (layer.poster.getAttribute("src") !== path) layer.poster.src = path;
  stageFeatureImage.src = path;
  stageFeatureImage.style.setProperty("--film-position", film.position);
  stageFeature.dataset.orientation = orientation(film);
  stageBody.dataset.format = orientation(film);
  layer.element.classList.add("is-active");
  if (!initial) original.element.classList.remove("is-active");

  centerPreview.classList.remove("is-playing");
  updateStageCopy(film);
  if (!initial && !reducedMotion.matches && !stage.classList.contains("is-focus")) {
    const heading = stageTitle;
    heading.getAnimations().forEach(animation => animation.cancel());
    heading.animate(
      [{ opacity: .25, translate: "0 5px" }, { opacity: 1, translate: "0 0" }],
      { duration: 250, easing: "ease-out" }
    );
  }

  updateStageNavigation();
  updateIndexSelection();
  if (updateLocation) {
    const hash = `#film-${film.id}`;
    if (window.location.hash !== hash) history.replaceState(null, "", hash);
  }
  syncPreview();
}

function updateStageCopy(film) {
  const title = filmTitle(film);
  const halves = t(film.splitTitle, film.splitTitleEn);
  stageTitle.setAttribute("aria-label", title);
  Array.from(stageTitle.children).forEach((span, i) => { span.textContent = halves[i]; });
  fitStageTitle();
  transportName.textContent = title;
  stageFeature.setAttribute("aria-label", playLabel(film));
}

// Keep even the longest word inside its wing as the viewport and language change.
function fitStageTitle() {
  let widest = 1;
  for (const span of stageTitle.children) {
    const style = getComputedStyle(span);
    titleMeasure.font = style.fontStyle + " 100px " + style.fontFamily;
    for (const word of span.textContent.split(/\s+/)) {
      widest = Math.max(widest, titleMeasure.measureText(word).width / 100);
    }
  }
  stageTitle.style.setProperty("--word-ems", widest.toFixed(3));
}
document.fonts.addEventListener("loadingdone", fitStageTitle);

function cycleIndex(value, increment, length) {
  return (value + increment + length) % length;
}

function stepStage(increment) {
  const slot = stageOrder.indexOf(position);
  const next = cycleIndex(slot, increment, stageOrder.length);
  if (reducedMotion.matches || Math.abs(next - slot) > 1) renderStage(stageOrder[next]);
  else window.scrollTo({ top: next * scrollPitch(), behavior: "smooth" });
}

function updateStageNavigation() {
  const slot = stageOrder.indexOf(position);
  stageCounter.textContent = `${numberLabel(slot + 1)} / ${numberLabel(stageOrder.length)}`;
  progressButtons.forEach((button, index) => {
    if (index === position) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
  for (const { button, step } of neighboringCards) {
    const film = selectedFilms[stageOrder[cycleIndex(slot, step, stageOrder.length)]];
    const image = button.querySelector("img");
    button.dataset.orientation = orientation(film);
    image.src = posterPath(film);
    image.style.setProperty("--film-position", film.position);
    button.querySelector(".neighbor-title").textContent = filmTitle(film);
    button.setAttribute("aria-label", `${step < 0 ? t("上一支", "Previous") : t("下一支", "Next")} · ${filmTitle(film)}`);
  }
}

function setStageGroup(group) {
  stageGroup = group;
  stageOrder = group === "all"
    ? allPositions
    : allPositions.filter(i => selectedFilms[i].category === group);
  reelDistance.style.setProperty("--gaps", stageOrder.length - 1);
  stageCollectionButtons.forEach((button, key) => button.setAttribute("aria-pressed", String(key === group)));
  progress.style.setProperty("--step-count", stageOrder.length);
  progressButtons.clear();
  progress.replaceChildren();
  for (const [slot, index] of stageOrder.entries()) {
    const film = selectedFilms[index];
    const item = create("li", "progress-step");
    const button = create("button", "progress-button");
    button.type = "button";
    button.setAttribute("aria-label", `${numberLabel(slot + 1)} · ${filmTitle(film)}`);
    button.title = filmTitle(film);
    button.addEventListener("click", () => renderStage(index));
    item.append(button);
    progress.append(item);
    progressButtons.set(index, button);
  }
}

for (const group of ["all", ...Object.keys(categoryNames)]) {
  const button = create("button", "stage-collection", group === "all" ? t("全部精选", "All films") : categoryName(group));
  button.type = "button";
  button.addEventListener("click", () => {
    if (group === stageGroup) return;
    setStageGroup(group);
    renderStage(stageOrder.includes(position) ? position : stageOrder[0]);
  });
  stageCollections.append(button);
  stageCollectionButtons.set(group, button);
}
for (const { button, step } of neighboringCards) button.addEventListener("click", () => stepStage(step));

for (const layer of stageLayers) {
  layer.video.addEventListener("playing", () => {
    if (layer === stageLayers[activeLayer] && layer.video.dataset.id === layer.id) {
      layer.element.classList.add("has-video");
    }
  });
  layer.video.addEventListener("error", () => layer.element.classList.remove("has-video"));
}

function makeIndexEntry(index) {
  const film = selectedFilms[index];
  const button = create("button", "index-entry");
  button.type = "button";
  button.dataset.position = String(index);
  button.setAttribute("aria-label", playLabel(film));
  button.setAttribute("aria-haspopup", "dialog");
  button.title = filmTitle(film);

  const still = create("span", "index-thumb");
  still.style.setProperty("--film-position", film.position);
  const image = create("img");
  image.src = posterPath(film);
  image.alt = "";
  const firstScreen = indexOrder.indexOf(index) < 8;
  image.loading = firstScreen ? "eager" : "lazy";
  image.decoding = firstScreen ? "sync" : "async";
  const play = create("span", "index-play");
  play.setAttribute("aria-hidden", "true");
  still.append(image, play);

  const detail = create("span", "index-detail");
  detail.append(
    create("span", "index-number", numberLabel(index + 1)),
    create("strong", "index-film-title", filmTitle(film)),
    create("span", "index-film-category", categoryName(film.category)),
    create("span", "index-film-time", durationLabel(film))
  );
  button.append(still, detail);
  button.addEventListener("click", () => openPlayer(index, still, indexOrder));
  return button;
}

function renderIndex() {
  indexOrder = allPositions.filter(index => indexFilter === "all" || selectedFilms[index].category === indexFilter);
  indexGrid.replaceChildren(...indexOrder.map(makeIndexEntry));
  indexCount.textContent = t(`${indexOrder.length} 支作品`, `${indexOrder.length} films`);
  for (const [key, button] of filterButtons) {
    button.setAttribute("aria-pressed", String(key === indexFilter));
  }
  updateIndexSelection();
}

function openIndex() {
  if (aboutDialog.open) aboutDialog.close();
  if (!indexGrid.childElementCount) renderIndex();
  indexDialog.showModal();
  syncPreview();
}

for (const category of ["all", ...Object.keys(categoryNames)]) {
  const button = create("button", "filter-control", category === "all" ? t("全部", "All") : categoryName(category));
  button.type = "button";
  button.addEventListener("click", () => {
    if (category === indexFilter) return;
    indexFilter = category;
    renderIndex();
    indexContent.scrollTop = 0;
  });
  indexFilters.append(button);
  filterButtons.set(category, button);
}

indexView.addEventListener("click", () => {
  const list = indexDialog.dataset.view !== "list";
  indexDialog.dataset.view = list ? "list" : "grid";
  indexView.setAttribute("aria-pressed", String(list));
  indexView.textContent = list ? t("图册", "Grid") : t("列表", "List");
  indexContent.scrollTop = 0;
  if (!reducedMotion.matches) {
    indexGrid.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
  }
});

function playerKeys(element) {
  const origin = element?.getBoundingClientRect();
  const target = playerDialog.getBoundingClientRect();
  if (!origin || origin.width < 1 || origin.height < 1 || !target.width || !target.height) {
    return [{ opacity: 0, transform: "scale(.98)" }, { opacity: 1, transform: "none" }];
  }
  const start = `translate(${origin.left - target.left}px, ${origin.top - target.top}px) scale(${origin.width / target.width}, ${origin.height / target.height})`;
  return [{ opacity: 0.25, transform: start }, { opacity: 1, transform: "none" }];
}

function animatePlayer(closing = false) {
  if (reducedMotion.matches) return null;
  playerMotion?.cancel();
  const keys = playerKeys(playerOrigin);
  if (closing) keys.reverse();
  playerMotion = playerShell.animate(keys, {
    duration: closing ? 260 : 390,
    easing: closing ? "cubic-bezier(.35,0,.45,1)" : "cubic-bezier(.18,.75,.26,1)",
    fill: "both"
  });
  return playerMotion;
}

function setPlayerFit(fit) {
  playerShell.dataset.fit = fit;
  playerFit.textContent = fit === "original" ? t("铺满画面", "Fill frame") : t("原画幅", "Original ratio");
}

function updatePlayerProgress() {
  const length = filmPlayer.duration;
  const valid = Number.isFinite(length) && length > 0;
  playerSeek.disabled = !valid;
  playerSeek.max = valid ? length : 1;
  playerSeek.value = valid ? filmPlayer.currentTime : 0;
  playerSeek.style.setProperty("--played", `${valid ? filmPlayer.currentTime / length * 100 : 0}%`);
  playerTime.textContent = `${timeLabel(filmPlayer.currentTime)} / ${timeLabel(length)}`;
  playerSeek.setAttribute("aria-valuetext", timeLabel(filmPlayer.currentTime));
}

function updatePlayerButtons() {
  playerPlay.textContent = filmPlayer.paused ? t("播放", "Play") : t("暂停", "Pause");
  playerMute.textContent = filmPlayer.muted ? t("开启声音", "Unmute") : t("静音", "Mute");
}

function updatePlayerCopy(film) {
  playerTitle.textContent = filmTitle(film);
  playerCategory.hidden = playerSummary.hidden = !film.sourcePage;
  const category = film.categoryLabel
    ? t(film.categoryLabel, film.categoryLabelEn || film.categoryLabel)
    : categoryName(film.category);
  playerCategory.textContent = film.duration ? `${category} · ${durationLabel(film)}` : category;
  const credit = film.id === "10"
    ? t(" 全片采用 AI 实拍，由黄明池独立制作。", " Produced entirely with AI by Mingchi Huang.")
    : "";
  playerSummary.textContent = filmSummary(film) + credit;
  const breakdown = typeof getBreakdownLabel === "function" ? getBreakdownLabel(film) : "";
  playerBreakdown.hidden = !breakdown;
  playerBreakdown.textContent = breakdown;
}

function playSelection(cursor) {
  playerCursor = cursor;
  const film = playerClips[cursor];
  playerCurrent = film;
  if (film.stageIndex !== undefined) renderStage(film.stageIndex);
  filmPlayer.pause();
  updatePlayerCopy(film);
  const frameOrientation = orientation(film);
  playerShell.dataset.orientation = frameOrientation;
  setPlayerFit("original");
  playerError.hidden = true;
  filmPlayer.poster = film.poster || posterPath(film, true);
  playerShell.style.setProperty("--player-poster", `url("${filmPlayer.poster}")`);
  filmPlayer.src = film.video || videoPath(film);
  fileLink.href = filmPlayer.getAttribute("src");
  updatePlayerProgress();
  filmPlayer.play().catch(updatePlayerButtons);
}

function openExhibitPlayer(clips, cursor, origin) {
  if (playerDialog.open) return;
  playerClips = clips;
  playerOrigin = origin;
  playerClosing = false;
  playerTitle.textContent = filmTitle(clips[cursor]);
  for (const button of playerDialog.querySelectorAll(".player-navigation button")) {
    button.disabled = clips.length < 2;
  }
  playerDialog.showModal();
  syncPreview();
  playSelection(cursor);
  const animation = animatePlayer();
  animation?.finished.then(() => animation.cancel(), () => {});
}

function openPlayer(index, origin, order = stageOrder) {
  openExhibitPlayer(order.map(stageIndex => ({ ...selectedFilms[stageIndex], stageIndex })), order.indexOf(index), origin);
}

function closePlayer() {
  if (playerClosing || !playerDialog.open) return;
  playerClosing = true;
  filmPlayer.pause();
  if (document.fullscreenElement === playerShell) document.exitFullscreen().catch(() => {});
  const animation = animatePlayer(true);
  if (animation) animation.finished.then(() => playerDialog.close(), () => playerDialog.close());
  else playerDialog.close();
}

function stepPlayer(increment) {
  if (playerClosing || playerClips.length < 2) return;
  playSelection(cycleIndex(playerCursor, increment, playerClips.length));
}

for (const dialog of [indexDialog, playerDialog, aboutDialog]) {
  const close = dialog === playerDialog ? closePlayer : () => dialog.close();
  dialog.querySelector("[data-close]").addEventListener("click", close);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("click", event => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener("close", syncPreview);
}

playerDialog.addEventListener("close", () => {
  playerMotion?.cancel();
  playerMotion = null;
  playerClosing = false;
  playerCurrent = null;
  filmPlayer.pause();
  filmPlayer.removeAttribute("src");
  filmPlayer.load();
});
filmPlayer.addEventListener("error", () => {
  if (playerDialog.open && filmPlayer.getAttribute("src")) playerError.hidden = false;
});

for (const event of ["timeupdate", "loadedmetadata", "durationchange", "emptied"]) {
  filmPlayer.addEventListener(event, updatePlayerProgress);
}
for (const event of ["playing", "pause", "ended", "volumechange"]) {
  filmPlayer.addEventListener(event, updatePlayerButtons);
}

function togglePlayback() {
  if (filmPlayer.paused) filmPlayer.play().catch(updatePlayerButtons);
  else filmPlayer.pause();
}

playerPlay.addEventListener("click", togglePlayback);
filmPlayer.addEventListener("click", togglePlayback);
playerMute.addEventListener("click", () => { filmPlayer.muted = !filmPlayer.muted; });
playerSeek.addEventListener("input", () => { filmPlayer.currentTime = Number(playerSeek.value); });
playerFit.addEventListener("click", () => setPlayerFit(playerShell.dataset.fit === "fill" ? "original" : "fill"));
playerFullscreen.hidden = !document.fullscreenEnabled && typeof filmPlayer.webkitEnterFullscreen !== "function";
playerFullscreen.addEventListener("click", () => {
  if (document.fullscreenElement === playerShell) document.exitFullscreen().catch(() => {});
  else if (document.fullscreenEnabled) playerShell.requestFullscreen().catch(() => {});
  else filmPlayer.webkitEnterFullscreen();
});
function updateFullscreenLabel() {
  playerFullscreen.textContent = document.fullscreenElement === playerShell ? t("退出全屏", "Exit fullscreen") : t("全屏", "Fullscreen");
}
document.addEventListener("fullscreenchange", updateFullscreenLabel);

function changeFocusMode(enabled) {
  stage.classList.toggle("is-focus", enabled);
  stageTitle.inert = enabled;
  stageFeature.inert = enabled;
  for (const { button } of neighboringCards) button.inert = enabled;
  focusButton.textContent = enabled ? t("显示信息", "Show info") : t("纯画面", "Focus");
  focusButton.setAttribute("aria-pressed", String(enabled));
}

focusButton.addEventListener("click", () => changeFocusMode(focusButton.getAttribute("aria-pressed") !== "true"));
stage.addEventListener("pointermove", event => {
  if (!stage.classList.contains("is-focus") || event.pointerType !== "mouse" || reducedMotion.matches) return;
  const rect = stage.getBoundingClientRect();
  stage.style.setProperty("--guide-x", `${event.clientX - rect.left}px`);
  stage.style.setProperty("--guide-y", `${event.clientY - rect.top}px`);
});

previewButton.addEventListener("click", () => {
  previewEnabled = !previewEnabled;
  syncPreview();
});
reducedMotion.addEventListener("change", event => {
  if (event.matches) previewEnabled = false;
  syncPreview();
});
document.addEventListener("visibilitychange", syncPreview);

document.querySelector("#home-stage").addEventListener("click", event => {
  event.preventDefault();
  setStageGroup("all");
  renderStage(0);
});
document.querySelector("#stage-previous").addEventListener("click", () => stepStage(-1));
document.querySelector("#stage-next").addEventListener("click", () => stepStage(1));
document.querySelector("#player-previous").addEventListener("click", () => stepPlayer(-1));
document.querySelector("#player-next").addEventListener("click", () => stepPlayer(1));
document.querySelector("#show-index").addEventListener("click", openIndex);
document.querySelector("#index-from-about").addEventListener("click", openIndex);
document.querySelector("#open-about").addEventListener("click", () => {
  aboutDialog.showModal();
  syncPreview();
});
stageFeature.addEventListener("click", () => openPlayer(position, stageFeature));

document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target === filmPlayer || event.target === playerSeek) return;
  const increments = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 };
  const increment = increments[event.key];
  if (playerDialog.open && playerDialog.contains(event.target) && increment && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
    event.preventDefault();
    stepPlayer(increment);
  } else if (!anyDialogOpen() && increment && reelVisible && window.scrollY <= reelDistance.offsetHeight + 2) {
    event.preventDefault();
    stepStage(increment);
    if (event.target.classList.contains("progress-button")) progressButtons.get(position)?.focus();
  } else if (!anyDialogOpen() && event.key === "Escape" && stage.classList.contains("is-focus")) {
    changeFocusMode(false);
  }
});

let scrollFrame = 0;
function readReelScroll() {
  scrollFrame = 0;
  const pitch = scrollPitch();
  const progress = Math.min(stageOrder.length - 1, Math.max(0, window.scrollY / pitch));
  const slot = Math.round(progress);
  const offset = reducedMotion.matches ? 0 : progress - slot;
  if (stageOrder[slot] !== position) {
    readingScroll = true;
    renderStage(stageOrder[slot], false, window.scrollY <= reelDistance.offsetHeight);
    readingScroll = false;
  }
  const travel = stageBody.clientHeight * (stageBody.clientWidth <= 700 ? .34 : .455);
  function placeCard(button, index) {
    const distance = index - offset;
    const near = Math.max(0, 1 - Math.abs(distance));
    button.style.setProperty("--shift", (distance * travel).toFixed(2) + "px");
    button.style.setProperty("--zoom", (.46 + near * .54).toFixed(4));
    button.style.setProperty("--visibility", (.70 + near * .30).toFixed(3));
  }
  placeCard(filmSpread, 0);
  neighboringCards.forEach(({button, step}) => placeCard(button, step));
  const nextVisible = window.scrollY < reelRun.offsetHeight - stage.clientHeight * .15;
  if (reelVisible !== nextVisible) {
    reelVisible = nextVisible;
    syncPreview();
  }
}
function queueReelScroll() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(readReelScroll);
}
window.addEventListener("scroll", queueReelScroll, { passive: true });
let settledY = 0;
function settleReel() {
  const y = window.scrollY;
  if (anyDialogOpen() || y > reelDistance.offsetHeight || !stageOrder.length) {
    settledY = y;
    return;
  }
  const pitch = scrollPitch();
  const movement = y - settledY;
  const previous = Math.round(settledY / pitch);
  let slot = Math.round(y / pitch);
  if (slot === previous && Math.abs(movement) >= Math.min(46, pitch * .17)) {
    slot = Math.min(stageOrder.length - 1, Math.max(0, slot + Math.sign(movement)));
  }
  const target = slot * pitch;
  settledY = target;
  if (Math.abs(target - y) > 1) window.scrollTo({ top: target, behavior: reducedMotion.matches ? "instant" : "smooth" });
}
if ("onscrollend" in window) window.addEventListener("scrollend", settleReel);
else {
  let settleTimer;
  window.addEventListener("scroll", () => {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settleReel, 180);
  }, { passive: true });
}
new ResizeObserver(() => {
  if (window.scrollY <= reelDistance.offsetHeight && !anyDialogOpen()) alignScroll(position);
  queueReelScroll();
}).observe(stageBody);

window.addEventListener("hashchange", () => {
  const match = positionFromHash();
  if (!anyDialogOpen() && match >= 0) renderStage(match, false, false);
});

function updateFilmLanguage() {
  updateStageCopy(selectedFilms[position]);
  updateStageNavigation();
  for (const [key, button] of stageCollectionButtons) button.textContent = key === "all" ? t("全部精选", "All films") : categoryName(key);
  for (const [key, button] of filterButtons) button.textContent = key === "all" ? t("全部", "All") : categoryName(key);
  for (const [index, button] of progressButtons) {
    const label = filmTitle(selectedFilms[index]);
    button.title = label;
    button.setAttribute("aria-label", `${numberLabel(stageOrder.indexOf(index) + 1)} · ${label}`);
  }
  for (const button of indexGrid.querySelectorAll(".index-entry")) {
    const film = selectedFilms[Number(button.dataset.position)];
    button.title = filmTitle(film);
    button.setAttribute("aria-label", playLabel(film));
    button.querySelector(".index-film-title").textContent = filmTitle(film);
    button.querySelector(".index-film-category").textContent = categoryName(film.category);
  }
  indexCount.textContent = t(`${indexOrder.length} 支作品`, `${indexOrder.length} films`);
  indexView.textContent = indexDialog.dataset.view === "list" ? t("图册", "Grid") : t("列表", "List");
  previewButton.textContent = previewEnabled ? t("暂停预览", "Pause preview") : t("播放预览", "Play preview");
  changeFocusMode(stage.classList.contains("is-focus"));
  if (playerCurrent) updatePlayerCopy(playerCurrent);
  setPlayerFit(playerShell.dataset.fit);
  updatePlayerButtons();
  updateFullscreenLabel();
}
document.addEventListener("portfolio-language", updateFilmLanguage);

const initialPosition = positionFromHash();
setStageGroup("all");
renderStage(initialPosition < 0 ? 0 : initialPosition, true, false);


if (initialPosition >= 0) alignScroll(initialPosition);
queueReelScroll();


updateFilmLanguage();
