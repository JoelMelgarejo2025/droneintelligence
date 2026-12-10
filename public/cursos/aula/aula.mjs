const byId = (id) => document.getElementById(id);
const lessons = [...document.querySelectorAll('.classroom-lesson')];
const lessonLinks = [...document.querySelectorAll('.lesson-nav a')];
const courseSlug = 'dron-o-satelite';
const message = byId('aula-estado');
const complete = byId('completar');
const next = byId('siguiente');
const previous = byId('anterior');
const enroll = byId('inscribirme');
const retry = byId('reintentar-aula');
let lessonIndex = 0;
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
  for (const [index, lesson] of lessons.entries()) {
    const active = index === lessonIndex;
    lesson.hidden = false;
    lesson.open = active;
    if (!active) lesson.querySelector('video')?.pause();
    const link = lessonLinks[index];
    if (active) link.setAttribute('aria-current', 'step');
    else link.removeAttribute('aria-current');
    link.querySelector('span').textContent = completed.has(lesson.id) ? 'Completada' : '';
  }
  next.hidden = lessonIndex === lessons.length - 1;
  previous.hidden = lessonIndex === 0;
  complete.hidden = !enrolled;
  complete.disabled = busy || completed.has(current.id);
  complete.textContent = completed.has(current.id) ? 'Lección completada' : 'Marcar lección completada';
  byId('avance-panel').hidden = !enrolled;
  byId('avance').value = completed.size;
  byId('avance-texto').textContent = completed.size + ' de ' + lessons.length + ' completadas';
}

function selectLesson(index, focus = false) {
  if (index < 0 || index >= lessons.length) return;
  lessonIndex = index;
  render();
  if (focus) lessons[index].querySelector('h2').focus();
}

function locationLesson() {
  return lessons.findIndex((lesson) => '#' + lesson.id === location.hash);
}

function navigate(index) {
  history.pushState(null, '', '#' + lessons[index].id);
  selectLesson(index, true);
}

for (const [index, link] of lessonLinks.entries()) {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(index);
  });
}
window.addEventListener('hashchange', () => {
  const index = locationLesson();
  if (index >= 0 || !location.hash) selectLesson(Math.max(index, 0));
});
next.addEventListener('click', () => navigate(lessonIndex + 1));
previous.addEventListener('click', () => navigate(lessonIndex - 1));
byId('acciones-aula').hidden = false;
selectLesson(Math.max(locationLesson(), 0));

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
      completed = new Set(saved.map((row) => row.lesson_slug));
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
