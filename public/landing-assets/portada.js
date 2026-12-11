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

const explorer = document.getElementById('demo');
const orthoImage = document.getElementById('demo-image');
const orthoSelector = document.getElementById('demo-select');
const orthoLink = document.getElementById('demo-open');
const orthoPosition = document.getElementById('demo-position');
const previousOrtho = explorer.querySelector('.carousel-prev');
const nextOrtho = explorer.querySelector('.carousel-next');
let activeOrtho = 3;

function showOrtho(index) {
  activeOrtho = (index + publicOrthos.length) % publicOrthos.length;
  const project = publicOrthos[activeOrtho];
  const title = project.name.startsWith('Proyecto ')
    ? 'Ortomosaico ' + String(activeOrtho + 1).padStart(2, '0')
    : project.name.split(' · ')[0];
  const source = activeOrtho < 4
    ? '/landing-assets/project-' + (activeOrtho + 1) + '.webp'
    : project.preview_url;
  if (orthoImage.getAttribute('src') !== source) orthoImage.src = source;
  orthoImage.alt = 'Vista aérea georreferenciada · ' + title;
  document.getElementById('demo-title').textContent = title;
  document.getElementById('demo-coordinates').textContent =
    Math.abs(project.la).toFixed(5) + '° ' + (project.la < 0 ? 'S' : 'N') + ' · ' +
    Math.abs(project.lo).toFixed(5) + '° ' + (project.lo < 0 ? 'O' : 'E');
  document.getElementById('demo-crs').textContent = project.meta.source_crs;
  document.getElementById('demo-resolution').textContent =
    (project.meta.source_resolution[0] * 100).toFixed(2).replace('.', ',') + ' cm/px';
  orthoSelector.value = String(activeOrtho);
  orthoPosition.textContent = (activeOrtho + 1) + ' de ' + publicOrthos.length + ' · ' + title;
  orthoLink.href = '/app/?project=' + encodeURIComponent(project.id);
}

orthoSelector.replaceChildren(...publicOrthos.map((project, index) => new Option(project.name, index)));
for (const control of [orthoSelector, previousOrtho, nextOrtho]) control.disabled = false;
orthoSelector.addEventListener('change', () => showOrtho(Number(orthoSelector.value)));
previousOrtho.addEventListener('click', () => showOrtho(activeOrtho - 1));
nextOrtho.addEventListener('click', () => showOrtho(activeOrtho + 1));
explorer.addEventListener('keydown', event => {
  if (event.target === orthoSelector || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  showOrtho(activeOrtho + (event.key === 'ArrowRight' ? 1 : -1));
});
document.getElementById('toggle-image').addEventListener('click', event => {
  const enabled = orthoImage.classList.toggle('grayscale');
  event.currentTarget.setAttribute('aria-pressed', String(enabled));
  event.currentTarget.setAttribute('aria-label', enabled ? 'Volver a imagen en color' : 'Cambiar a vista en escala de grises');
});
showOrtho(activeOrtho);
