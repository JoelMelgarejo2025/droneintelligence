const status = document.getElementById('viewer-status');
const loginLink = document.querySelector('#viewer-access a');
const account = new URL(loginLink.href);
const project = new URLSearchParams(location.search).get('project');
if (project && /^drone-[a-f0-9]{24}$/i.test(project)) {
  account.searchParams.set('project', project);
}
loginLink.href = account.href;

async function openViewer() {
  const config = window.DRONEINTELLIGENCE_SUPABASE;
  if (!config?.url || !config.publishableKey) throw new Error('Configuración de acceso incompleta.');
  if (sessionStorage.getItem('droneintelligence-password-setup') === '1') {
    location.replace(account.href);
    return;
  }
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
  const client = createClient(config.url, config.publishableKey);
  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session) {
    location.replace(account.href);
    return;
  }
  const { data, error } = await client.auth.getUser();
  if (error?.status >= 500 || (error && !error.status)) throw error;
  if (error || !data.user?.email_confirmed_at || data.user.is_anonymous) {
    status.textContent = 'Necesitas una cuenta con correo confirmado para usar el visor.';
    return;
  }

  client.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') location.replace(account.href);
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) location.reload();
  });

  const template = document.getElementById('viewer-template');
  const content = template.content.cloneNode(true);
  const scripts = [...content.querySelectorAll('script')];
  template.replaceWith(content);
  document.getElementById('viewer-access').remove();
  for (const source of scripts) {
    const script = document.createElement('script');
    script.textContent = source.textContent;
    source.replaceWith(script);
  }
}

openViewer().catch(() => {
  status.textContent = 'No pudimos comprobar tu sesión. Recarga la página o vuelve a iniciar sesión.';
});
