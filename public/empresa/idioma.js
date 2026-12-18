(() => {
  const key = 'di-language';
  let lang = navigator.language.toLowerCase().startsWith('en') ? 'en' : 'es';
  try { lang = localStorage.getItem(key) || lang; } catch {}
  const picker = document.createElement('div');
  picker.id = 'di-lang';
  for (const code of ['es','en']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.lang = code;
    button.textContent = code.toUpperCase();
    button.setAttribute('aria-label', code === 'es' ? 'Español' : 'English');
    button.setAttribute('aria-pressed', String(code === lang));
    button.onclick = () => {
      if (code === lang) return;
      try { localStorage.setItem(key, code); } catch {}
      location.reload();
    };
    picker.append(button);
  }
  document.body.append(picker);
  if (lang !== 'en') return;
  fetch('/empresa/en.json').then(response => response.json()).then(messages => {
    const attributes = ['alt','title','placeholder','aria-label','aria-roledescription'];
    const translate = text => {
      const normalized = text.trim().replace(/\s+/g,' ');
      const value = Object.hasOwn(messages,normalized) ? messages[normalized] : null;
      return value ? text.replace(text.trim(), () => value) : text;
    };
    const ignore = 'script,style,code,pre,textarea,[contenteditable],#di-lang,[translate=no]';
    function visit(node) {
      if (node.nodeType === 3) {
        const result = translate(node.data);
        if (node.data !== result) node.data = result;
        return;
      }
      if (node.nodeType !== 1 || node.matches(ignore)) return;
      if (node.tagName === 'OPTION' && !node.hasAttribute('value')) node.value = node.textContent.trim();
      for (const attr of attributes) {
        const original = node.getAttribute(attr);
        if (original && translate(original) !== original) node.setAttribute(attr, translate(original));
      }
      node.childNodes.forEach(visit);
    }
    document.documentElement.lang = 'en';
    document.title = translate(document.title);
    document.querySelectorAll('meta[name=description],meta[property^="og:"]').forEach(meta => meta.content = translate(meta.content));
    visit(document.body);
    new MutationObserver(records => {
      for (const record of records) {
        if (record.target.parentElement?.closest(ignore)) continue;
        if (record.type === 'childList') record.addedNodes.forEach(visit);
        else visit(record.target);
      }
    }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
  }).catch(error => console.error('English translation unavailable',error));
})();
