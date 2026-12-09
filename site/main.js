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
video.addEventListener('timeupdate', () => {
  const current = chapterButtons
    .filter((button) => Number(button.dataset.at) <= video.currentTime + 0.05)
    .at(-1);
  chapterButtons.forEach((button) =>
    button.setAttribute('aria-current', String(button === current))
  );
});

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
