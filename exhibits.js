function getBreakdownLabel(clip) {
  if (!clip) return "";
  if (clip.id === "08") return t("查看场景原图", "View scene studies");
  if (clip.breakdownLabel) return t("查看分镜", "View storyboard");
  return filmBreakdowns[clip.id] ? t("查看成片拆帧", "View film stills") : "";
}

(() => {
  const detail = document.querySelector("#exhibit-detail");
  const detailTitle = document.querySelector("#detail-title");
  const detailKicker = document.querySelector("#detail-kicker");
  const detailContent = document.querySelector("#detail-content");
  const lightbox = document.querySelector("#exhibit-image");
  const lightboxImage = document.querySelector("#lightbox-image");
  const lightboxCaption = document.querySelector("#lightbox-caption");
  const previousImage = document.querySelector("#lightbox-previous");
  const nextImage = document.querySelector("#lightbox-next");
  const bindings = new WeakMap();
  let lightboxFrames = [];
  let lightboxIndex = 0;
  let returnDetail = null;
  let resumeClip = null;

  function bilingual(node, zh, en, attribute) {
    const render = () => {
      const value = t(zh, en);
      if (attribute) node.setAttribute(attribute, value);
      else node.textContent = value;
    };
    node.dataset.exhibitText = "";
    bindings.set(node, render);
    render();
    return node;
  }

  const label = (tag, cls, zh, en) => bilingual(create(tag, cls), zh, en);
  const imageCount = number => [`${number} 张图`, `${number} images`];

  function showDialog(dialog, content) {
    if (!dialog.open) dialog.showModal();
    if (content) content.scrollTop = 0;
    syncPreview();
  }

  function imageElement(source) {
    const image = create("img");
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.src = source;
    return image;
  }

  function buttonWith(className, action) {
    const button = create("button", className);
    button.type = "button";
    button.addEventListener("click", action);
    return button;
  }

  function galleryCard(project) {
    const button = buttonWith("exhibit-card", () => showDetail(project));
    button.dataset.project = project.id;
    button.setAttribute("aria-haspopup", "dialog");
    const cover = create("span", "exhibit-cover");
    cover.append(imageElement(project.poster));
    const copy = create("span", "exhibit-card-copy");
    const total = project.frames.length;
    copy.append(
      label("span", "exhibit-card-category", project.categoryLabel, project.categoryLabelEn),
      label("strong", "exhibit-card-title", project.title, project.titleEn),
      label("span", "exhibit-card-count", ...(project.video
        ? [`${total} 张分镜 · 成片`, `${total} storyboard frames · Film`]
        : imageCount(total)))
    );
    button.append(cover, copy);
    return button;
  }

  function studyTile(frame) {
    const button = buttonWith("study-tile", () => showImage(visualStudies, visualStudies.indexOf(frame)));
    button.dataset.study = frame.id;
    button.setAttribute("aria-haspopup", "dialog");
    const image = imageElement(frame.thumb);
    image.width = frame.width;
    image.height = frame.height;
    const caption = create("span", "study-caption");
    caption.append(label("span", "", frame.title, frame.titleEn));
    button.append(image, caption);
    return button;
  }

  function buildStudies() {
    const shelf = document.querySelector("#graphics-shelf");
    for (const {title, titleEn, layout, frames, filmId} of studySeries) {
      const section = create("section", "study-series");
      section.dataset.layout = layout;
      const heading = label("h3", "study-series-title", title, titleEn);
      const header = create("div", "study-series-header");
      header.append(heading);
      if (filmId) {
        const film = selectedFilms.find(item => item.id === filmId);
        const watch = buttonWith("study-film-link", () => {
          const clip = { ...film, video: videoPath(film), poster: posterPath(film) };
          openExhibitPlayer([clip], 0, watch);
        });
        bilingual(watch, `播放《${film.title}》`, `Watch ${film.titleEn}`);
        watch.setAttribute("aria-haspopup", "dialog");
        header.append(watch);
      }
      const group = create("div", "study-works");
      group.append(...frames.map(studyTile));
      section.append(header, group);
      shelf.append(section);
    }
    document.querySelector("#poster-shelf").append(...graphicExhibits.map(galleryCard));
  }

  function playArchive(project) {
    const index = archiveExhibits.indexOf(project);
    const origin = document.querySelector(`#boards-shelf [data-project="${project.id}"] .exhibit-cover`);
    returnDetail = project;
    detail.close();
    openExhibitPlayer(archiveExhibits, index, origin);
  }

  function frameTile(project, frame, index) {
    const button = buttonWith("exhibit-frame", () => showImage(project.frames, index));
    button.setAttribute("aria-haspopup", "dialog");
    const media = create("span", "exhibit-frame-media");
    media.append(imageElement(frame.thumb || frame.image));
    const caption = create("span", "exhibit-frame-caption");
    if (frame.time) caption.append(create("span", "exhibit-time", frame.time));
    caption.append(label("span", "exhibit-frame-label", frame.caption, frame.captionEn));
    button.append(media, caption);
    return button;
  }

  function showDetail(project) {
    bilingual(detailTitle, project.title, project.titleEn);
    bilingual(detailKicker, project.sourceLabel, project.sourceLabelEn);
    detail.dataset.kind = project.sourcePage ? "storyboards" : playerDialog.open ? "stills" : "graphics";
    detail.dataset.orientation = project.height > project.width ? "portrait" : "landscape";
    const summary = create("div", "exhibit-detail-summary");
    summary.append(label("p", "exhibit-summary-text", project.summary, project.summaryEn));
    if (playerDialog.open) {
      summary.append(bilingual(buttonWith("exhibit-play", () => detail.close()), "返回成片", "Return to film"));
    } else if (project.video) {
      const watch = bilingual(buttonWith("exhibit-play", () => playArchive(project)), "播放对应成片", "Play finished film");
      watch.setAttribute("aria-haspopup", "dialog");
      summary.append(watch);
    }

    const frameHeading = create("div", "exhibit-frame-heading");
    const total = project.frames.length;
    const count = project.sourcePage
      ? [`作品集第 ${project.sourcePage} 页 · ${total} 张分镜`, `Portfolio, p. ${project.sourcePage} · ${total} storyboard frames`]
      : imageCount(total);
    frameHeading.append(label("p", "exhibit-frame-count", ...count));
    const frames = create("div", "exhibit-frame-grid");
    frames.append(...project.frames.map((frame, index) => frameTile(project, frame, index)));
    detailContent.replaceChildren(summary, frameHeading, frames);
    showDialog(detail, detailContent);
  }

  function renderLightbox() {
    const frame = lightboxFrames[lightboxIndex];
    lightboxImage.alt = t(frame.caption, frame.captionEn);
    if (lightboxImage.getAttribute("src") !== frame.image) lightboxImage.src = frame.image;
    const title = t(frame.title || frame.caption, frame.titleEn || frame.captionEn);
    lightboxCaption.replaceChildren(
      create("span", "", frame.time ? `${frame.time} · ${title}` : title),
      create("span", "lightbox-count", `${lightboxIndex + 1} / ${lightboxFrames.length}`)
    );
    previousImage.disabled = lightboxFrames.length < 2;
    nextImage.disabled = lightboxFrames.length < 2;
  }

  function stepLightbox(step) {
    lightboxIndex = (lightboxIndex + step + lightboxFrames.length) % lightboxFrames.length;
    renderLightbox();
  }

  function showImage(frames, index) {
    lightboxFrames = frames;
    lightboxIndex = index;
    renderLightbox();
    showDialog(lightbox);
  }

  function openPlayerBreakdown() {
    const clip = playerCurrent;
    if (!getBreakdownLabel(clip)) return;
    let project = archiveExhibits.find(item => item.id === clip.id);
    if (!project && clip.id === "08") {
      project = { ...clip, sourceLabel: "场景原图", sourceLabelEn: "Scene studies", frames: studySeries.find(series => series.filmId === clip.id).frames };
    } else if (!project && filmBreakdowns[clip.id]) {
      project = {
        ...clip, sourceLabel: "成片拆帧", sourceLabelEn: "Film stills",
        frames: filmBreakdowns[clip.id].map(([time, caption, captionEn], index) => ({
          image: `assets/selected/frames/${clip.id}-${String(index + 1).padStart(2, "0")}.webp`, time, caption, captionEn
        }))
      };
    }
    if (!project) return;
    resumeClip = !filmPlayer.paused && !filmPlayer.ended ? clip : null;
    filmPlayer.pause();
    showDetail(project);
  }

  document.querySelector("#boards-shelf").append(...archiveExhibits.map(galleryCard));
  buildStudies();
  document.querySelector("#player-breakdown").addEventListener("click", openPlayerBreakdown);
  lightboxCaption.setAttribute("aria-live", "polite");
  previousImage.addEventListener("click", () => stepLightbox(-1));
  nextImage.addEventListener("click", () => stepLightbox(1));

  document.addEventListener("portfolio-language", () => {
    document.querySelectorAll("[data-exhibit-text]").forEach(node => bindings.get(node)?.());
    if (lightbox.open) renderLightbox();
  });

  for (const dialog of [detail, lightbox]) {
    dialog.querySelector("[data-exhibit-close]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", syncPreview);
  }
  lightbox.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    stepLightbox(event.key === "ArrowLeft" ? -1 : 1);
  });
  let swipeStart;
  lightboxImage.addEventListener("pointerdown", event => {
    if (event.pointerType !== "touch") return;
    swipeStart = event.isPrimary ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
  });
  lightboxImage.addEventListener("pointerup", event => {
    const start = swipeStart;
    swipeStart = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(event.clientY - start.y) * 1.4) {
      stepLightbox(dx < 0 ? 1 : -1);
    }
  });
  lightboxImage.addEventListener("pointercancel", () => { swipeStart = null; });

  lightbox.addEventListener("close", () => lightboxImage.removeAttribute("src"));
  detail.addEventListener("close", () => {
    const resume = resumeClip && playerDialog.open && resumeClip === playerCurrent;
    resumeClip = null;
    if (resume) filmPlayer.play().catch(() => {});
  });
  playerDialog.addEventListener("close", () => {
    const project = returnDetail;
    returnDetail = null;
    if (project) showDetail(project);
  });
})();
