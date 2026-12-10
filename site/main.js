// Puts the visitor's platform first, ties the chapter tabs to the video, and marks the guide section in view.

const os = (() => {
  const platform = (
    navigator.userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent
  ).toLowerCase();
  if (platform.includes('mac')) return 'mac';
  if (platform.includes('win')) return 'windows';
  if (platform.includes('linux') && !/android/i.test(navigator.userAgent))
    return 'linux';
  return undefined;
})();

if (os) {
  const button = document.querySelector(`.get [data-os="${os}"]`);
  button.classList.add('primary');
  button.parentElement.prepend(button);
  document
    .querySelector(`.platform[data-os="${os}"]`)
    .classList.add('detected');
}

const video = document.getElementById('demo');
const chapterButtons = [...document.querySelectorAll('.chapters button')];
chapterButtons.forEach((button) =>
  button.addEventListener('click', () => {
    video.currentTime = Number(button.dataset.at);
    video.play();
  })
);
const strip = document.querySelector('.chapters');
const showChapter = () => {
  const index = Math.max(0, chapterButtons.findLastIndex((button) => Number(button.dataset.at) <= video.currentTime + 0.05));
  const current = chapterButtons[index];
  const from = index === 0 ? 0 : Number(current.dataset.at);
  const to = Number(chapterButtons[index + 1]?.dataset.at ?? video.duration);
  current.style.setProperty('--progress', `${Math.min(100, Math.max(0, ((video.currentTime - from) / (to - from)) * 100))}%`);
  if (current.getAttribute('aria-current') === 'true') return;
  chapterButtons.forEach((button) => button.setAttribute('aria-current', String(button === current)));
  // Keep the playing chapter visible in the scrolling strip, without scrolling the page.
  const tab = current.parentElement;
  if (tab.offsetLeft < strip.scrollLeft || tab.offsetLeft + tab.offsetWidth > strip.scrollLeft + strip.clientWidth) {
    strip.scrollTo({ left: tab.offsetLeft - 16, behavior: 'smooth' });
  }
};
video.addEventListener('timeupdate', showChapter);
video.addEventListener('seeked', showChapter);

document.querySelectorAll('.copy').forEach((button) =>
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(
      document.getElementById(button.dataset.copy).textContent
    );
    button.textContent = 'Copied';
    setTimeout(() => {
      button.textContent = 'Copy';
    }, 2000);
  })
);

const links = new Map(
  [...document.querySelectorAll('.rooms a')].map((a) => [a.hash.slice(1), a])
);
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      document
        .querySelectorAll('.pane.current')
        .forEach((pane) => pane.classList.remove('current'));
      entry.target.classList.add('current');
      links.forEach((a, id) =>
        a.setAttribute('aria-current', String(id === entry.target.id))
      );
    }
  },
  { rootMargin: '-30% 0px -60% 0px' }
);
document.querySelectorAll('.pane').forEach((pane) => observer.observe(pane));
