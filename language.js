let portfolioLanguage = document.documentElement.lang;

function t(chinese, english) {
  return portfolioLanguage === "en" ? english : chinese;
}

const localizedText = Array.from(document.querySelectorAll("[data-zh]"), element => ({
  element, en: element.textContent, zh: element.dataset.zh
}));
const localizedLabels = Array.from(document.querySelectorAll("[data-zh-label]"), element => ({
  element, en: element.getAttribute("aria-label"), zh: element.dataset.zhLabel
}));
const languageButtons = document.querySelectorAll("[data-language-toggle]");

function applyLanguage() {
  document.documentElement.lang = portfolioLanguage;
  document.title = t("黄明池｜影像与平面作品", "Mingchi Huang — Films & Stills");
  document.querySelector('meta[name="description"]').content = t(
    "黄明池的 AIGC 品牌作品集，收录精选影像、分镜与成片、珠宝静物和场景视觉。",
    "AI brand films, storyboards, jewelry still lifes and visual studies by Mingchi Huang."
  );
  for (const item of localizedText) item.element.textContent = t(item.zh, item.en);
  for (const item of localizedLabels) item.element.setAttribute("aria-label", t(item.zh, item.en));
  for (const button of languageButtons) {
    button.lang = t("en", "zh-CN");
    button.textContent = t("EN", "中文");
    button.setAttribute("aria-label", t("Switch to English", "切换到中文"));
    button.title = button.getAttribute("aria-label");
  }
}

for (const button of languageButtons) {
  button.addEventListener("click", () => {
    portfolioLanguage = t("en", "zh-CN");
    applyLanguage();
    document.dispatchEvent(new CustomEvent("portfolio-language", { detail: { language: portfolioLanguage } }));
  });
}
applyLanguage();

const chapterNavigation = document.querySelector(".archive-navigation");
const sectionLinks = Array.from(chapterNavigation.querySelectorAll("a[href]"));
const chapters = sectionLinks.map(link => document.getElementById(link.hash.slice(1)));

function updateChapterNavigation() {
  const cutoff = chapterNavigation.offsetHeight + 3;
  const atEnd = Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 1;
  const current = atEnd
    ? chapters.length - 1
    : chapters.findLastIndex(section => section.getBoundingClientRect().top <= cutoff);
  sectionLinks.forEach((link, index) => {
    if (index === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
const chapterObserver = new IntersectionObserver(updateChapterNavigation, { rootMargin: "-12% 0px -70% 0px" });
chapters.forEach(section => chapterObserver.observe(section));
window.addEventListener("scrollend", updateChapterNavigation);
window.addEventListener("load", updateChapterNavigation);
document.addEventListener("portfolio-language", () => requestAnimationFrame(updateChapterNavigation));
document.querySelectorAll(".collection-drawer").forEach(drawer => drawer.addEventListener("toggle", updateChapterNavigation));

