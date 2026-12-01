"use strict";

const scenes = Array.from(document.querySelectorAll(".scene"));
const chapterLinks = Array.from(document.querySelectorAll(".chapter"));
const menu = document.querySelector("#chapter-list");
const menuButton = document.querySelector("#index-button");
const previous = document.querySelector("#prev");
const next = document.querySelector("#next");
const twoDigits = (number) => String(number).padStart(2, "0");
let activeIndex = 0;

function toggleMenu(open) {
  menu.hidden = !open;
  menuButton.setAttribute("aria-expanded", String(open));
  if (open) chapterLinks[activeIndex].focus();
}

function renderChapter(focusHeading = false) {
  const selected = scenes.findIndex(
    (scene) => "#" + scene.id === location.hash,
  );
  activeIndex = selected < 0 ? 0 : selected;
  scenes.forEach((scene, index) => {
    scene.classList.toggle("active", index === activeIndex);
    scene.inert = index !== activeIndex;
    if (index === activeIndex) scene.scrollTop = 0;
    if (index === activeIndex)
      chapterLinks[index].setAttribute("aria-current", "step");
    else chapterLinks[index].removeAttribute("aria-current");
  });
  const scene = scenes[activeIndex];
  const name = scene.getAttribute("aria-label");
  document.querySelector("#chapter-name").textContent = name;
  document.querySelector("#count").textContent =
    twoDigits(activeIndex + 1) + " / " + twoDigits(scenes.length);
  document.documentElement.style.setProperty(
    "--progress",
    ((activeIndex + 1) / scenes.length) * 100 + "%",
  );
  previous.disabled = activeIndex === 0;
  next.disabled = activeIndex === scenes.length - 1;
  toggleMenu(false);
  if (focusHeading) {
    scene.querySelector("h1, h2").focus({ preventScroll: true });
    document.querySelector("#announcement").textContent =
      "Chapter " + (activeIndex + 1) + " of " + scenes.length + ". " + name;
  }
}

function goToChapter(index) {
  const scene = scenes[index];
  if (!scene) return;
  if (location.hash !== "#" + scene.id)
    history.pushState(null, "", "#" + scene.id);
  renderChapter(true);
}

for (const link of document.querySelectorAll('a[href^="#"]')) {
  const index = scenes.findIndex((scene) => "#" + scene.id === link.hash);
  if (index < 0) continue;
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    goToChapter(index);
  });
}

for (const group of document.querySelectorAll("[data-switcher]")) {
  const options = Array.from(group.querySelectorAll("[data-option]"));
  const panels = Array.from(group.querySelectorAll("[data-panel]"));
  function choose(option) {
    for (const item of options)
      item.setAttribute("aria-pressed", String(item === option));
    for (const panel of panels)
      panel.hidden = panel.dataset.panel !== option.dataset.option;
  }
  for (const option of options) {
    const panel = panels.find(
      (item) => item.dataset.panel === option.dataset.option,
    );
    panel.id = group.closest("section").id + "-" + option.dataset.option;
    option.setAttribute("aria-controls", panel.id);
    option.addEventListener("click", () => choose(option));
  }
  choose(options[0]);
}

previous.addEventListener("click", () => goToChapter(activeIndex - 1));
next.addEventListener("click", () => goToChapter(activeIndex + 1));
menuButton.addEventListener("click", () => toggleMenu(menu.hidden));
document.addEventListener("click", (event) => {
  if (
    !menu.hidden &&
    !menu.contains(event.target) &&
    !menuButton.contains(event.target)
  )
    toggleMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (document.querySelector("#clip-dialog").open) return;
  if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (event.key === "Escape" && !menu.hidden) {
    toggleMenu(false);
    menuButton.focus();
    return;
  }
  if (
    !menu.hidden ||
    event.target.closest("input, textarea, select, [contenteditable=true]")
  )
    return;
  const moves = {
    ArrowLeft: activeIndex - 1,
    ArrowRight: activeIndex + 1,
    Home: 0,
    End: scenes.length - 1,
  };
  if (Object.hasOwn(moves, event.key)) {
    event.preventDefault();
    goToChapter(moves[event.key]);
  }
});
window.addEventListener("hashchange", () => renderChapter(true));
window.addEventListener("popstate", () => renderChapter());

const full = document.querySelector("#fullscreen");
if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
  full.hidden = false;
  full.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      document.querySelector("#announcement").textContent =
        "Full screen is unavailable in this browser.";
    }
  });
  document.addEventListener("fullscreenchange", () => {
    full.textContent = document.fullscreenElement
      ? "Exit full screen ↙"
      : "Full screen ↗";
  });
}

const form = document.querySelector("#intro-form");
const compose = document.querySelector("#compose");
function updateDraft() {
  const name = form.querySelector("#athlete").value.trim();
  const topic = form.querySelector("#topic").value.trim();
  const subject = name
    ? "Podcast introduction — " + name
    : "Athlete podcast introduction";
  const body =
    "Hey Kent,\n\n" +
    (name
      ? "I’d like to introduce you to " + name + "."
      : "I’d like to introduce you to an athlete considering a video podcast.") +
    (topic ? "\n\nA topic that keeps coming up: " + topic : "") +
    "\n\nDo you have 20 minutes to talk through a first episode?";
  compose.href =
    "mailto:kent@antisocialfriendsclub.com?subject=" +
    encodeURIComponent(subject) +
    "&body=" +
    encodeURIComponent(body);
}
form.addEventListener("input", updateDraft);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  compose.click();
});
updateDraft();
document.documentElement.classList.add("js");
renderChapter();

const clipDialog = document.querySelector("#clip-dialog");
const videoScreen = document.querySelector("#video-screen");
const clipTrigger = document.querySelector("#watch-clip");
clipTrigger.addEventListener("click", (event) => {
  if (
    !clipDialog.showModal ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return;
  event.preventDefault();
  const player = document.createElement("iframe");
  player.title = "Landon Donovan on The Late Run";
  player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  player.referrerPolicy = "strict-origin-when-cross-origin";
  player.src =
    "https://www.youtube-nocookie.com/embed/KzcSsqfBMDU?autoplay=1&rel=0";
  videoScreen.replaceChildren(player);
  clipDialog.showModal();
});
document
  .querySelector("#close-clip")
  .addEventListener("click", () => clipDialog.close());
clipDialog.addEventListener("close", () => {
  videoScreen.replaceChildren();
  clipTrigger.focus({ preventScroll: true });
});
