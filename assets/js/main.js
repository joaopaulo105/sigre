/* =====================================================================
   SIGRE – comportamentos da página
   menu do celular · popup de contato · botão do WhatsApp · animações
   ===================================================================== */

const CONFIG = {
  /* Para receber as mensagens do formulário por e-mail, coloque aqui a URL
     de um serviço de formulários (ex.: https://formspree.io/f/SEU_ID) ou do
     seu próprio back-end. Deixando vazio, o botão "Enviar mensagem" abre o
     WhatsApp com a mensagem já escrita. */
  formEndpoint: '',
  whatsapp: '5563984041930'
};

/* ---------- menu do celular ---------- */
(function () {
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.getElementById('menu-mobile');
  if (!toggle || !menu) return;

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    menu.classList.toggle('is-open', open);
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
})();

/* ---------- popup "Entre em Contato" ---------- */
(function () {
  const popup = document.getElementById('popup-contato');
  if (!popup) return;
  const box = popup.querySelector('.popup__box');
  const closeBtn = popup.querySelector('.popup__close');
  let lastFocus = null;

  const open = (e) => {
    if (e) e.preventDefault();
    lastFocus = document.activeElement;
    popup.classList.remove('is-closing');
    popup.hidden = false;
    document.body.style.overflow = 'hidden';
    closeBtn.focus({ preventScroll: true });
  };

  const close = () => {
    if (popup.hidden || popup.classList.contains('is-closing')) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finish = () => {
      popup.hidden = true;
      popup.classList.remove('is-closing');
      document.body.style.overflow = '';
      if (lastFocus) lastFocus.focus({ preventScroll: true });
    };
    if (reduce) return finish();
    popup.classList.add('is-closing');
    box.addEventListener('animationend', finish, { once: true });
  };

  document.querySelectorAll('[data-popup-open="contato"]').forEach((el) => el.addEventListener('click', open));
  closeBtn.addEventListener('click', close);
  popup.addEventListener('click', (e) => { if (e.target === popup) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  /* envio do formulário */
  const form = document.getElementById('form-contato');
  const msg = form.querySelector('.form__msg');
  const btn = form.querySelector('.form__btn');

  const show = (text, isError) => {
    msg.textContent = text;
    msg.style.color = isError ? '#d9534f' : '';
    msg.hidden = false;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    let ok = true;
    form.querySelectorAll('.form__field').forEach((f) => {
      const valid = f.checkValidity() && f.value.trim() !== '';
      f.classList.toggle('is-invalid', !valid);
      if (!valid) ok = false;
    });
    if (!ok) return show('Preencha todos os campos com um e-mail válido.', true);

    const data = Object.fromEntries(new FormData(form));

    if (CONFIG.formEndpoint) {
      btn.disabled = true;
      try {
        const res = await fetch(CONFIG.formEndpoint, {
          method: 'POST',
          headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error(res.status);
        form.reset();
        show('A mensagem foi enviada com sucesso.');
      } catch (err) {
        show('Não foi possível enviar agora. Tente novamente ou fale pelo WhatsApp.', true);
      } finally {
        btn.disabled = false;
      }
      return;
    }

    const texto = `Olá! Meu nome é ${data.name} (${data.email}).\n\n${data.message}`;
    window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
    show('Abrimos o WhatsApp com a sua mensagem. É só tocar em enviar.');
  });
})();

/* ---------- botão flutuante do WhatsApp ---------- */
(function () {
  const wa = document.querySelector('.wa');
  if (!wa) return;
  const btn = wa.querySelector('.wa__btn');
  const box = wa.querySelector('.wa__box');
  btn.addEventListener('click', () => {
    const open = !wa.classList.contains('is-open');
    wa.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Fechar conversa do WhatsApp' : 'Abrir conversa no WhatsApp');
    box.setAttribute('aria-hidden', String(!open));
  });
})();

/* ---------- animações de entrada ao rolar a página ---------- */
(function () {
  const items = document.querySelectorAll('.anim');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const play = (el) => el.classList.add('animated', el.dataset.anim);

  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('animated'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        play(entry.target);
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -5% 0px' });
  items.forEach((el) => io.observe(el));
})();
