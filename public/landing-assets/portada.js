const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const compactJourney = matchMedia('(max-width: 690px)');
const journey = document.querySelector('.journey-grid');
const visual = journey.querySelector('.journey-visual');
const steps = [...journey.querySelectorAll('details')];
const image = document.getElementById('journey-image');
const caption = document.getElementById('journey-caption');
const screen = document.getElementById('journey-screen');
const report = document.getElementById('journey-report');

function updateJourney() {
  const active = steps.find((step) => step.open);
  const placement = compactJourney.matches && active ? active : journey;
  if (visual.parentElement !== placement) placement.append(visual);
  if (!active) return;
  const reportSelected = active.hasAttribute('data-report');
  screen.hidden = reportSelected;
  report.hidden = !reportSelected;
  if (!reportSelected) {
    const file = active.dataset.image;
    const source = 'landing-assets/' + file;
    screen.dataset.scene = file.slice('flujo-'.length, -'.webp'.length);
    if (image.getAttribute('src') !== source) image.src = source;
  }
  caption.textContent = active.dataset.caption;
}

for (const step of steps) step.addEventListener('toggle', updateJourney);
compactJourney.addEventListener('change', updateJourney);
updateJourney();

if (!reduceMotion.matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('home-arrival');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.12 });
  for (const section of document.querySelectorAll('.drone-showcase, .home-demo, .data-section, .journey-grid')) observer.observe(section);
}
