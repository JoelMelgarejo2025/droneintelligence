const byId = (id) => document.getElementById(id);
const lessons = [...document.querySelectorAll('.classroom-lesson')];
const lessonLinks = [...document.querySelectorAll('.lesson-nav a[data-lesson]')];
const courseSlug = 'dron-o-satelite';
const message = byId('aula-estado');
const complete = byId('completar');
const next = byId('siguiente');
const previous = byId('anterior');
const enroll = byId('inscribirme');
const retry = byId('reintentar-aula');
const titles = ['Drones y observación aérea', 'Dron o satélite: elegir la imagen', 'Uso responsable y calidad de datos'];
let lessonIndex = 0;
let quizMode = false;
let enrolled = false;
let accountId = null;
let requestId = 0;
let completed = new Set();
let busy = false;

function tell(text, focus = false) {
  message.textContent = text;
  if (text && focus) message.focus();
}

function render() {
  const current = lessons[lessonIndex];
  byId('lesson-screen').hidden = quizMode;
  byId('quiz-screen').hidden = !quizMode;
  document.body.classList.toggle('quiz-mode', quizMode);
  if (quizMode) return;
  byId('lesson-title').textContent = titles[lessonIndex];
  byId('lesson-kicker').textContent = 'MÓDULO 0' + (lessonIndex + 1);
  byId('lesson-count').textContent = String(lessonIndex + 1);
  for (const [index, lesson] of lessons.entries()) {
    const active = index === lessonIndex;
    lesson.hidden = !active;
    const link = lessonLinks[index];
    if (active) link.setAttribute('aria-current', 'step');
    else link.removeAttribute('aria-current');
    link.querySelector('[data-estado]').textContent = completed.has(lesson.id) ? 'Completada' : '';
  }
  previous.hidden = lessonIndex === 0;
  next.hidden = lessonIndex === lessons.length - 1;
  complete.hidden = !enrolled;
  complete.disabled = busy || completed.has(current.id);
  complete.textContent = completed.has(current.id) ? 'Lección completada ✓' : 'Marcar lección completada';
  byId('avance-panel').hidden = !enrolled;
  byId('avance').value = Math.min(completed.size, lessons.length);
  byId('avance-texto').textContent = Math.min(completed.size, lessons.length) + ' de ' + lessons.length + ' completadas';
}

function selectLesson(index, focus = false) {
  if (index < 0 || index >= lessons.length) return;
  lessonIndex = index;
  quizMode = false;
  render();
  if (focus) byId('lesson-title').focus();
}

function readRoute() {
  const params = new URLSearchParams(location.search);
  quizMode = params.get('quiz') === '1';
  const index = Number(params.get('leccion'));
  lessonIndex = Number.isInteger(index) && index >= 0 && index < lessons.length ? index : 0;
  render();
}

function navigate(index) {
  if (index < 0 || index >= lessons.length) return;
  history.pushState(null, '', '?leccion=' + index);
  selectLesson(index, true);
}

for (const [index, link] of lessonLinks.entries()) {
  link.href = '?leccion=' + index;
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(index);
  });
}
window.addEventListener('popstate', readRoute);
next.addEventListener('click', () => navigate(lessonIndex + 1));
previous.addEventListener('click', () => navigate(lessonIndex - 1));
byId('quiz-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const correct = ['a', 'a', 'a', 'a', 'a'];
  const score = correct.reduce((sum, answer, index) => sum + (form.get('q' + (index + 1)) === answer ? 1 : 0), 0);
  byId('quiz-result').textContent = 'Resultado: ' + score + ' de 5. ' + (score >= 4 ? '¡Muy bien! Has completado el repaso.' : 'Repasa los módulos y vuelve a intentarlo.');
  byId('quiz-result').focus();
});
readRoute();

function data(result) {
  if (result.error) throw result.error;
  return result.data;
}

function authMessage(error) {
  if (error.code === 'invalid_credentials') return 'El correo o la contraseña no son correctos.';
  if (error.code === 'email_not_confirmed') return 'Confirma tu correo antes de iniciar sesión.';
  return 'No se pudo completar la operación. Inténtalo de nuevo.';
}

async function connect() {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
  const config = window.DRONEINTELLIGENCE_SUPABASE;
  const client = createClient(config.url, config.publishableKey, { auth: { flowType: 'implicit' } });
  const getSession = async () => data(await client.auth.getSession()).session;

  async function currentSession(expectedId) {
    const session = await getSession();
    if (!session || session.user.id !== expectedId || accountId !== expectedId) throw new Error('La cuenta cambió.');
    return session;
  }

  async function loadLearning(session) {
    const request = ++requestId;
    accountId = session?.user.id ?? null;
    enrolled = false;
    completed = new Set();
    byId('invitado').hidden = Boolean(accountId);
    byId('estudiante').hidden = !accountId;
    enroll.hidden = true;
    retry.hidden = true;
    render();
    if (!accountId) return;
    byId('matricula-texto').textContent = 'Consultando tu matrícula…';
    const userId = accountId;
    try {
      const [membership, progress] = await Promise.all([
        client.from('academy_enrollments').select('course_slug').eq('user_id', userId).eq('course_slug', courseSlug).maybeSingle(),
        client.from('academy_completions').select('lesson_slug').eq('user_id', userId).eq('course_slug', courseSlug),
      ]);
      if (request !== requestId) return;
      const saved = data(progress);
      enrolled = Boolean(data(membership));
      completed = new Set(saved.map((row) => row.lesson_slug).filter((slug) => lessons.some((lesson) => lesson.id === slug)));
      byId('matricula-texto').textContent = enrolled ? 'Estás inscrito en este curso.' : 'Inscríbete para guardar tu avance en tu cuenta.';
      enroll.hidden = enrolled;
      render();
    } catch {
      if (request !== requestId) return;
      byId('matricula-texto').textContent = 'No se pudo consultar tu matrícula.';
      retry.hidden = false;
    }
  }

  async function run(button, action, explainError = authMessage) {
    if (busy) return;
    busy = true;
    button.disabled = true;
    tell('');
    try {
      await action();
    } catch (error) {
      tell(explainError(error), true);
    } finally {
      busy = false;
      button.disabled = false;
      render();
    }
  }

  function formAction(id, action) {
    byId(id).addEventListener('submit', (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const values = new FormData(form);
      run(event.submitter, () => action({ email: values.get('email').trim(), password: values.get('password') }, form));
    });
  }

  formAction('login-aula', async (credentials, form) => {
    const result = data(await client.auth.signInWithPassword(credentials));
    form.reset();
    await loadLearning(result.session);
    tell('Sesión iniciada.', true);
  });

  enroll.addEventListener('click', () => run(enroll, async () => {
    if (!accountId) return;
    const savedAccount = accountId;
    await currentSession(savedAccount);
    const result = await client.from('academy_enrollments').insert({ course_slug: courseSlug });
    if (result.error?.code !== '23505') data(result);
    await loadLearning(await currentSession(savedAccount));
    tell('Inscripción guardada.', true);
  }, () => 'No se pudo guardar la inscripción. Inténtalo de nuevo.'));

  retry.addEventListener('click', () => run(retry, async () => loadLearning(await getSession())));

  complete.addEventListener('click', () => run(complete, async () => {
    if (!enrolled) return;
    const savedAccount = accountId;
    const lesson = lessons[lessonIndex].id;
    await currentSession(savedAccount);
    const result = await client.from('academy_completions').insert({ course_slug: courseSlug, lesson_slug: lesson });
    if (result.error?.code !== '23505') data(result);
    if (savedAccount !== accountId) return;
    completed.add(lesson);
    tell(completed.size === lessons.length ? 'Completaste el curso.' : 'Avance guardado.', next.hidden);
    if (!next.hidden) next.focus();
  }, () => 'No se pudo guardar el avance. Inténtalo de nuevo.'));

  byId('salir-aula').addEventListener('click', (event) => run(event.currentTarget, async () => {
    data(await client.auth.signOut({ scope: 'local' }));
    await loadLearning(null);
    tell('Sesión cerrada.', true);
  }));

  client.auth.onAuthStateChange((event) => {
    if (event !== 'SIGNED_OUT' && event !== 'SIGNED_IN') return;
    setTimeout(() => {
      getSession().then((session) => {
        if ((session?.user.id ?? null) !== accountId) return loadLearning(session);
      }).catch(() => tell('No se pudo consultar tu matrícula. Recarga la página para reintentar.'));
    }, 0);
  });
  await loadLearning(await getSession());
}

connect().catch(() => tell('El acceso a la cuenta no está disponible en este momento. Puedes consultar las lecciones.'));
