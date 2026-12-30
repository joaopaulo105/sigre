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

/* ---------- popups (contato, solicitar acesso e galeria de módulos) ---------- */
const Popups = {};
document.querySelectorAll('.popup').forEach((popup) => {
  const box = popup.querySelector('.popup__box');
  const closeBtn = popup.querySelector('.popup__close');
  let lastFocus = null;

  const open = () => {
    lastFocus = document.activeElement;
    popup.classList.remove('is-closing');
    popup.hidden = false;
    document.body.classList.add('popup-aberto');
    closeBtn.focus({ preventScroll: true });
  };
  const close = () => {
    if (popup.hidden || popup.classList.contains('is-closing')) return;
    const finish = () => {
      popup.hidden = true;
      popup.classList.remove('is-closing');
      document.body.classList.remove('popup-aberto');
      if (lastFocus) lastFocus.focus({ preventScroll: true });
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
    popup.classList.add('is-closing');
    box.addEventListener('animationend', finish, { once: true });
  };
  closeBtn.addEventListener('click', close);
  popup.addEventListener('click', (e) => { if (e.target === popup) close(); });
  document.addEventListener('keydown', (e) => {
    if (popup.hidden) return;
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    /* o foco do teclado fica dentro do popup aberto */
    const focaveis = [...popup.querySelectorAll('a[href], button:not([disabled]), input, textarea')].filter((el) => el.offsetParent !== null);
    const primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
  });
  Popups[popup.id.replace('popup-', '')] = { open, close };
});
document.querySelectorAll('[data-popup-open]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); Popups[el.dataset.popupOpen].open(); }));

/* ---------- formulários: enviam para CONFIG.formEndpoint ou abrem o WhatsApp com a mensagem pronta ---------- */
function ligarFormulario(id, { validar = {}, mensagem }) {
  const form = document.getElementById(id);
  if (!form) return;
  const msg = form.querySelector('.form__msg');
  const btn = form.querySelector('.form__btn');
  const show = (text, isError) => {
    msg.textContent = text;
    msg.style.color = isError ? '#d9534f' : '';
    msg.hidden = false;
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    let erro = '', primeiro = null;
    form.querySelectorAll('.form__field').forEach((f) => {
      const vazio = f.value.trim() === '';
      const regra = !vazio && validar[f.name] ? validar[f.name](f.value) : '';
      const valid = !vazio && !regra && f.checkValidity();
      f.classList.toggle('is-invalid', !valid);
      f.setAttribute('aria-invalid', String(!valid));
      if (valid) return;
      primeiro = primeiro || f;
      erro = erro || (vazio ? 'Preencha todos os campos.' : regra || 'Informe um e-mail válido.');
    });
    if (erro) { primeiro.focus(); return show(erro, true); }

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
    window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(mensagem(data))}`, '_blank', 'noopener');
    show('Abrimos o WhatsApp com a sua mensagem. É só tocar em enviar.');
  });
}

const digitos = (v) => v.replace(/\D/g, '');
function cnpjValido(v) {
  const c = digitos(v);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const dv = (n) => {
    let soma = 0, peso = n - 7;
    for (let i = 0; i < n; i++) { soma += +c[i] * peso--; if (peso < 2) peso = 9; }
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(12) === +c[12] && dv(13) === +c[13];
}
const MASCARAS = {
  cnpj: (d) => d.slice(0, 14).replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2}\.\d{3})(\d)/, '$1.$2').replace(/^(\d{2}\.\d{3}\.\d{3})(\d)/, '$1/$2').replace(/(\/\d{4})(\d)/, '$1-$2'),
  telefone: (d) => d.slice(0, 11).replace(/^(\d{2})(\d)/, '($1) $2').replace(d.length > 10 ? /(\d{5})(\d{1,4})$/ : /(\d{4})(\d{1,4})$/, '$1-$2')
};
Object.entries(MASCARAS).forEach(([nome, mascara]) => {
  const campo = document.querySelector(`#form-acesso [name="${nome}"]`);
  if (campo) campo.addEventListener('input', () => { campo.value = mascara(digitos(campo.value)); });
});

ligarFormulario('form-contato', { mensagem: (d) => `Olá! Meu nome é ${d.name} (${d.email}).\n\n${d.message}` });
ligarFormulario('form-acesso', {
  validar: {
    cnpj: (v) => (cnpjValido(v) ? '' : 'Confira o CNPJ: o número informado não é válido.'),
    telefone: (v) => (digitos(v).length >= 10 ? '' : 'Informe o telefone com DDD.')
  },
  mensagem: (d) => `Olá! Gostaria de solicitar acesso ao SIGRE.\n\nNome da Instituição: ${d.instituicao}\nCNPJ: ${d.cnpj}\nTelefone: ${d.telefone}\nContato: ${d.contato}\nE-mail institucional: ${d.email}`
});

/* ---------- galeria "Conhecer Módulos" ---------- */
(function () {
  const popup = document.getElementById('popup-modulos');
  if (!popup || typeof MODULOS === 'undefined') return;
  const q = (s) => popup.querySelector(s);
  const menu = q('.galeria__menu'), img = q('.galeria__img');
  /* todas as telas em sequência, para Anterior/Próxima passar de um módulo para o outro */
  const telas = MODULOS.flatMap((m) => m.telas.map((t, i) => ({ ...t, modulo: m, i })));
  let atual = 0;

  menu.innerHTML = MODULOS.map((m) => `<button type="button" data-ir="${m.id}"><svg class="ic" aria-hidden="true"><use href="#${m.icone}"/></svg><span>${m.nome}</span></button>`).join('');
  function mostrar(n) {
    atual = (n + telas.length) % telas.length;
    const t = telas[atual];
    q('.galeria__titulo').textContent = t.modulo.nome;
    q('.galeria__desc').textContent = t.modulo.descricao;
    q('.galeria__legenda').textContent = t.legenda;
    q('.galeria__conta').textContent = `Tela ${t.i + 1} de ${t.modulo.telas.length}`;
    img.alt = `Tela do SIGRE: ${t.legenda}`;
    img.src = `assets/img/modulos/${t.img}.webp`;
    menu.querySelectorAll('button').forEach((b) => {
      const ativo = b.dataset.ir === t.modulo.id;
      b.classList.toggle('is-active', ativo);
      if (ativo) { b.setAttribute('aria-current', 'true'); menu.scrollTo({ left: b.offsetLeft - 16 }); } else b.removeAttribute('aria-current');
    });
    const proxima = telas[(atual + 1) % telas.length];
    new Image().src = `assets/img/modulos/${proxima.img}.webp`;
  }
  const irPara = (id) => mostrar(telas.findIndex((t) => t.modulo.id === id));
  document.querySelectorAll('[data-modulo]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); irPara(el.dataset.modulo); Popups.modulos.open(); }));
  menu.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) irPara(b.dataset.ir); });
  popup.querySelectorAll('[data-passo]').forEach((b) => b.addEventListener('click', () => mostrar(atual + Number(b.dataset.passo))));
  document.addEventListener('keydown', (e) => {
    if (popup.hidden) return;
    if (e.key === 'ArrowRight') mostrar(atual + 1);
    if (e.key === 'ArrowLeft') mostrar(atual - 1);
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
