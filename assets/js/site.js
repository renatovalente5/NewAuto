/* ==========================================================================
   NEWAUTO

   Regra da casa: o site tem de funcionar sem isto. Sem JavaScript perde-se o
   menu do telemóvel, os filtros, a fotografia ampliada e o mapa — e mais nada.
   O stock aparece todo, as fichas lêem-se, a galeria desliza com o dedo e os
   contactos funcionam.

   Sem biblioteca nenhuma: cada comportamento cabe num bloco que se lê de uma vez.
   ========================================================================== */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* navegação privada */ } };
  const lido = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const esquecer = (k) => { try { localStorage.removeItem(k); } catch { /* navegação privada */ } };
  const NF = new Intl.NumberFormat('pt-PT', { useGrouping: 'always' });
  const suave = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  const largo = matchMedia('(min-width: 1024px)');

  /* ------------------------------------------------------------------------
     1. O cabeçalho encolhe ao descer e volta a crescer no topo, a acompanhar o
        dedo (o Renato, 19 dez 2026: a subir depressa até ao topo, chegava
        pequeno e só depois crescia — «tem de ser fluido e ir direto para o
        sitio certo»).

     A posição é toda do CSS (dois `sticky`, ver o cabeçalho no estilo.css):
     se viesse daqui, chegava um fotograma atrasada e saltava. Daqui só vem o
     --p, de 0 a 1 enquanto se desce a diferença entre a altura grande e a
     pequena (--topo-max e --topo-min no CSS), que faz o tamanho do logótipo.
     Conta a partir do sítio onde o cabeçalho começa: com a faixa dos dados de
     exemplo por cima dele, só começa a encolher depois de ela sair do ecrã.
     As medidas leem-se ao abrir, no resize, no load e quando muda o «reduzir
     movimento», nunca a cada fotograma; e só com o CSS carregado: medir antes
     dele fazia o Safari calcular os estilos sem o CSS, e o logótipo animava
     quando ele chegasse. Enquanto não houver medidas, volta a medir ao rolar.

     A sombra (a classe) continua com dois limiares de propósito — entra aos
     90 px e só sai abaixo dos 30: com um limiar único, um dedo parado em cima
     da fronteira punha-a a piscar.
  ------------------------------------------------------------------------ */
  const topo = $('#topo');
  const aviso = $('.aviso-demo');
  const folhas = $$('link[rel="stylesheet"]');
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
  let encolhido = false;
  let inicio = 0, encolher = 0, medido = false, pAgora = -1;
  function medir() {
    if (!topo || !folhas.every((l) => !!l.sheet)) return;
    const cs = getComputedStyle(topo);
    const max = parseFloat(cs.getPropertyValue('--topo-max'));
    const min = parseFloat(cs.getPropertyValue('--topo-min'));
    medido = Number.isFinite(max) && Number.isFinite(min);
    encolher = medido ? Math.max(0, max - min) : 0;
    inicio = aviso ? aviso.offsetHeight : 0;
  }
  function aoRolar() {
    const y = window.scrollY;
    if (!encolhido && y > 90) { encolhido = true; topo?.classList.add('topo--encolhido'); }
    else if (encolhido && y < 30) { encolhido = false; topo?.classList.remove('topo--encolhido'); }
    if (!medido) medir();
    if (!medido) return;
    // sem diferença entre as alturas («reduzir movimento») fica logo pequeno
    const p = encolher ? Math.round(Math.min(1, Math.max(0, (y - inicio) / encolher)) * 1000) / 1000 : 1;
    if (p !== pAgora) { pAgora = p; topo.style.setProperty('--p', String(p)); }
  }
  const remedir = () => { medido = false; aoRolar(); };
  addEventListener('scroll', aoRolar, { passive: true });
  addEventListener('resize', remedir, { passive: true });
  addEventListener('load', remedir);
  folhas.forEach((l) => l.addEventListener('load', remedir));
  reduzir.addEventListener?.('change', remedir);
  aoRolar();

  /* ------------------------------------------------------------------------
     2. Menu de ecrã inteiro.

     Nasce com `hidden` no HTML e é este script que o tira: quem não tiver
     JavaScript nunca fica com um painel que não sabe fechar.
  ------------------------------------------------------------------------ */
  const menu = $('#menu');
  const btnMenu = $('#btn-menu');
  if (menu && btnMenu) {
    menu.hidden = false;
    let ultimoFoco = null;
    const focaveis = () => $$('a[href], button:not([disabled])', menu).filter((el) => el.offsetParent !== null);
    const aberto = () => document.body.classList.contains('menu-aberto');

    function abrir() {
      ultimoFoco = document.activeElement;
      document.body.classList.add('menu-aberto');
      btnMenu.setAttribute('aria-expanded', 'true');
      btnMenu.setAttribute('aria-label', 'Fechar menu');
      /* O cabeçalho volta ao tamanho grande: é o espaço que o menu reserva no
         topo, e assim o botão de fechar cai onde estava o de abrir. O tamanho
         é do CSS (`.menu-aberto .topo`); aqui sai a sombra. */
      topo?.classList.remove('topo--encolhido');
      focaveis()[0]?.focus();
    }
    function fechar({ devolverFoco = true } = {}) {
      document.body.classList.remove('menu-aberto');
      btnMenu.setAttribute('aria-expanded', 'false');
      btnMenu.setAttribute('aria-label', 'Abrir menu');
      encolhido = false;
      aoRolar();
      // sem rolar: a página fica onde estava quando o menu abriu
      if (devolverFoco) (ultimoFoco instanceof HTMLElement ? ultimoFoco : btnMenu).focus({ preventScroll: true });
    }

    btnMenu.addEventListener('click', () => (aberto() ? fechar() : abrir()));
    $$('a[href]', menu).forEach((a) => a.addEventListener('click', () => fechar({ devolverFoco: false })));
    document.addEventListener('keydown', (e) => {
      if (!aberto()) return;
      if (e.key === 'Escape') { e.preventDefault(); fechar(); return; }
      if (e.key !== 'Tab') return;
      /* Prender o foco: o botão de fechar vive no cabeçalho, fora do painel. */
      const lista = [...focaveis(), btnMenu];
      const primeiro = lista[0], ultimo = lista[lista.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    });
    largo.addEventListener('change', (e) => { if (e.matches && aberto()) fechar({ devolverFoco: false }); });
  }

  /* ------------------------------------------------------------------------
     3. Montra: filtros que contam, ordenação, e a folha do telemóvel.

     Cada opção mostra quantas viaturas daria SE fosse escolhida, com os outros
     filtros como estão — e apaga-se quando daria zero. O estado vai para o
     endereço, para um filtro se poder partilhar (e as marcas da página inicial
     entram por aí: `viaturas/?marca=BMW`).

     Esconde-se com `hidden`, e a folha de estilo tem `[hidden] { display: none
     !important }`. Sem esse `!important`, o `display` do cartão ganhava e os
     cartões «escondidos» continuavam à vista.
  ------------------------------------------------------------------------ */
  const forma = $('#filtros');
  const grelha = $('#grelha');
  if (forma && grelha) {
    const cartoes = $$('.cartao', grelha);
    const GRUPOS = ['marca', 'segmento', 'combustivel', 'caixa'];
    const cursores = [
      { el: $('#preco-max'), chave: 'preco', param: 'ate', rot: (v) => `Até ${NF.format(v)} €` },
      { el: $('#km-max'), chave: 'km', param: 'km', rot: (v) => `Até ${NF.format(v)} km` },
    ].filter((c) => c.el);
    const contagem = $('#contagem');
    const vazio = $('#vazio');
    const activos = $('#activos');
    const ordem = $('#ordem');
    const limpar = $('#limpar');
    const btnFiltros = $('#btn-filtros');
    const nFiltros = $('#n-filtros');
    const folha = $('#folha');
    const folhaCorpo = $('#folha-corpo');
    const folhaVer = $('#folha-ver');
    const lado = $('#lado-filtros');
    const quantas = (n) => `<b>${n}</b> ${n === 1 ? 'viatura' : 'viaturas'}`;

    const escolhidos = (g) => $$(`input[name="${g}"]:checked`, forma).map((i) => i.value);
    function criterios() {
      const c = GRUPOS.map((g) => [g, escolhidos(g)]).filter(([, v]) => v.length);
      const tectos = cursores.map((k) => [k, Number(k.el.value)]).filter(([k, v]) => v < Number(k.el.max));
      return { c, tectos };
    }
    const passa = (cartao, { c, tectos }, ignorar = '') =>
      c.every(([g, vals]) => g === ignorar || vals.includes(cartao.dataset[g]))
      && tectos.every(([k, v]) => Number(cartao.dataset[k.chave]) <= v);

    function aplicar({ historico = true } = {}) {
      const cr = criterios();
      let n = 0;
      for (const c of cartoes) {
        const ok = passa(c, cr);
        c.hidden = !ok;
        if (ok) n++;
      }
      if (contagem) contagem.innerHTML = quantas(n);
      if (vazio) vazio.hidden = n > 0;
      if (folhaVer) folhaVer.textContent = n === 0 ? 'Nenhuma viatura' : `Ver ${n} ${n === 1 ? 'viatura' : 'viaturas'}`;

      /* As contagens de cada opção: quantas passariam com esta opção, mantendo
         os outros grupos como estão. */
      for (const g of GRUPOS) {
        for (const input of $$(`input[name="${g}"]`, forma)) {
          const k = cartoes.filter((c) => passa(c, cr, g) && c.dataset[g] === input.value).length;
          const chip = input.closest('.chip');
          const b = $('[data-n]', chip);
          if (b) b.textContent = k;
          chip.classList.toggle('chip--zero', k === 0 && !input.checked);
          chip.classList.toggle('chip--on', input.checked);
        }
      }

      const total = cr.c.reduce((a, [, v]) => a + v.length, 0) + cr.tectos.length;
      if (limpar) limpar.hidden = total === 0;
      if (nFiltros) { nFiltros.hidden = total === 0; nFiltros.textContent = total; }

      if (activos) {
        activos.innerHTML = '';
        for (const [g, vals] of cr.c) for (const v of vals) activos.append(etiqueta(v, () => { $(`input[name="${g}"][value="${CSS.escape(v)}"]`, forma).checked = false; aplicar(); }));
        for (const [k, v] of cr.tectos) activos.append(etiqueta(k.rot(v), () => { k.el.value = k.el.max; mostrarCursor(k); aplicar(); }));
        if (total > 1) {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'ligacao'; b.textContent = 'Limpar tudo';
          b.addEventListener('click', limparTudo);
          activos.append(b);
        }
        activos.hidden = total === 0;
      }

      if (historico) {
        const url = new URL(location.href);
        url.search = '';
        for (const [g, vals] of cr.c) url.searchParams.set(g, vals.join(','));
        for (const [k, v] of cr.tectos) url.searchParams.set(k.param, String(v));
        if (ordem && ordem.value !== 'ordem') url.searchParams.set('ordem', ordem.value);
        history.replaceState(null, '', url);
      }
    }

    function etiqueta(texto, tirar) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'activo';
      b.setAttribute('aria-label', `Tirar o filtro ${texto}`);
      b.innerHTML = `<span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>`;
      b.firstChild.textContent = texto;
      b.addEventListener('click', tirar);
      return b;
    }

    function mostrarCursor(k) {
      const saida = $(`#${k.el.id}-saida`);
      const v = Number(k.el.value);
      if (saida) saida.textContent = k.chave === 'preco' ? `${NF.format(v)} €` : `${NF.format(v)} km`;
    }

    function ordenar() {
      const modo = ordem?.value || 'ordem';
      const chave = {
        'preco-asc': (c) => Number(c.dataset.preco),
        'preco-desc': (c) => -Number(c.dataset.preco),
        'km-asc': (c) => Number(c.dataset.km),
        'ano-desc': (c) => -Number(c.dataset.ano),
        ordem: (c) => Number(c.dataset.ordem),
      }[modo];
      cartoes
        .map((c) => [chave(c), Number(c.dataset.ordem), c])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1])
        .forEach(([, , c]) => grelha.appendChild(c));
    }

    function limparTudo() {
      forma.reset();
      cursores.forEach((k) => { k.el.value = k.el.max; mostrarCursor(k); });
      aplicar();
    }

    forma.addEventListener('change', () => aplicar());
    cursores.forEach((k) => k.el.addEventListener('input', () => { mostrarCursor(k); aplicar(); }));
    ordem?.addEventListener('change', () => { ordenar(); aplicar(); });
    limpar?.addEventListener('click', limparTudo);
    $('#limpar-2')?.addEventListener('click', limparTudo);
    $('#folha-limpar')?.addEventListener('click', limparTudo);

    /* A folha do telemóvel. O formulário muda-se para dentro dela ao abrir e
       volta para a coluna ao fechar — o que estava escolhido vai junto.
       `devolver()` é idempotente e chamado de vários sítios: há browsers onde o
       `close()` não dispara o evento `close`. */
    if (folha && folhaCorpo && btnFiltros && lado) {
      btnFiltros.hidden = false;
      if (folha.open) folha.close();   // o Chrome restaura o [open] ao recarregar
      const devolver = () => { if (forma.parentElement !== lado) lado.prepend(forma); };
      const fecharFolha = () => { if (folha.open) folha.close(); devolver(); btnFiltros.focus(); };
      btnFiltros.addEventListener('click', () => {
        folhaCorpo.append(forma);
        folha.showModal();
      });
      $$('[data-fechar]', folha).forEach((b) => b.addEventListener('click', fecharFolha));
      folha.addEventListener('close', devolver);
      folha.addEventListener('click', (e) => { if (e.target === folha) fecharFolha(); });
      largo.addEventListener('change', (e) => { if (e.matches) { if (folha.open) folha.close(); devolver(); } });
    }

    /* Estado inicial vindo do endereço. */
    const p = new URL(location.href).searchParams;
    for (const g of GRUPOS) {
      for (const v of (p.get(g) || '').split(',').filter(Boolean)) {
        const el = $$(`input[name="${g}"]`, forma).find((i) => i.value === v);
        if (el) el.checked = true;
      }
    }
    for (const k of cursores) {
      const v = Number(p.get(k.param));
      if (v) { k.el.value = String(v); mostrarCursor(k); }
    }
    if (ordem && p.get('ordem') && [...ordem.options].some((o) => o.value === p.get('ordem'))) {
      ordem.value = p.get('ordem');
      ordenar();
    }
    aplicar({ historico: false });
  }

  /* ------------------------------------------------------------------------
     4. Galeria da ficha: desliza com o dedo (scroll-snap nativo), setas no
        computador, miniaturas, contador, e a fotografia ampliada num <dialog>.

     Sem JavaScript a faixa continua a deslizar e as miniaturas são âncoras.
  ------------------------------------------------------------------------ */
  const pista = $('#galeria-pista');
  if (pista) {
    const slides = $$('.galeria__slide', pista);
    const actual = $('#galeria-actual');
    const minis = $$('.galeria__miniaturas a');
    const total = slides.length;
    let indice = 0;

    const ir = (i, comportamento = suave()) => {
      const alvo = (i + total) % total;
      const salto = Math.abs(alvo - indice) > 1;
      pista.scrollTo({ left: alvo * pista.clientWidth, behavior: salto ? 'auto' : comportamento });
    };
    const marcar = (i) => {
      if (i === indice) return;
      indice = i;
      if (actual) actual.textContent = String(i + 1);
      minis.forEach((m, k) => {
        if (k === i) {
          m.setAttribute('aria-current', 'true');
          /* Rolar a fila das miniaturas, e só ela: um scrollIntoView arrastava a
             página inteira para cima e para baixo. */
          const fila = m.parentElement.parentElement;
          const esq = m.offsetLeft - fila.offsetLeft;
          if (esq < fila.scrollLeft || esq + m.offsetWidth > fila.scrollLeft + fila.clientWidth) {
            fila.scrollTo({ left: esq - fila.clientWidth / 2 + m.offsetWidth / 2, behavior: suave() });
          }
        } else m.removeAttribute('aria-current');
      });
    };
    let pedido = false;
    pista.addEventListener('scroll', () => {
      if (pedido) return;
      pedido = true;
      requestAnimationFrame(() => { pedido = false; marcar(Math.round(pista.scrollLeft / pista.clientWidth)); });
    }, { passive: true });
    $$('#galeria [data-passo]').forEach((b) => b.addEventListener('click', () => ir(indice + Number(b.dataset.passo))));
    minis.forEach((m) => m.addEventListener('click', (e) => { e.preventDefault(); ir(Number(m.dataset.ir)); }));
    pista.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); ir(indice + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); ir(indice - 1); }
    });
    addEventListener('resize', () => pista.scrollTo({ left: indice * pista.clientWidth }));

    /* A fotografia ampliada. As fotografias vêm de um <script type="application/json">
       escrito pelo gerador; os elementos só se criam na primeira abertura. */
    const caixa = $('#lightbox');
    const lbPista = $('#lightbox-pista');
    const lbConta = $('#lightbox-conta');
    const dados = $('#fotos-viatura');
    if (caixa && lbPista && dados) {
      if (caixa.open) caixa.close();
      const fotos = JSON.parse(dados.textContent);
      const titulo = $('.painel__titulo')?.firstChild?.textContent?.trim() || 'Viatura';
      let lbIndice = 0;
      const montar = () => {
        if (lbPista.children.length) return;
        fotos.forEach((f, k) => {
          const li = document.createElement('li');
          const pic = document.createElement('picture');
          if (f.s) {
            const s = document.createElement('source');
            s.type = 'image/webp'; s.srcset = f.s; s.sizes = '100vw';
            pic.append(s);
          }
          const img = document.createElement('img');
          img.src = f.f; img.width = f.w; img.height = f.h; img.decoding = 'async';
          img.loading = 'lazy';
          if (f.m) img.style.maxWidth = `min(100%, ${f.m}px)`;
          img.alt = `${titulo} — fotografia ${k + 1} de ${fotos.length}`;
          pic.append(img);
          li.append(pic);
          lbPista.append(li);
        });
      };
      const mostrarConta = () => { if (lbConta) lbConta.textContent = `${lbIndice + 1} / ${fotos.length}`; };
      const lbIr = (i, comportamento = suave()) => {
        lbIndice = (i + fotos.length) % fotos.length;
        lbPista.scrollTo({ left: lbIndice * lbPista.clientWidth, behavior: comportamento });
        mostrarConta();
      };
      $$('[data-ampliar]', pista).forEach((b) => b.addEventListener('click', () => {
        montar();
        caixa.showModal();
        requestAnimationFrame(() => lbIr(Number(b.dataset.ampliar), 'auto'));
      }));
      let lbPedido = false;
      lbPista.addEventListener('scroll', () => {
        if (lbPedido) return;
        lbPedido = true;
        requestAnimationFrame(() => {
          lbPedido = false;
          lbIndice = Math.round(lbPista.scrollLeft / lbPista.clientWidth);
          mostrarConta();
        });
      }, { passive: true });
      $$('[data-passo]', caixa).forEach((b) => b.addEventListener('click', () => lbIr(lbIndice + Number(b.dataset.passo))));
      $$('[data-fechar]', caixa).forEach((b) => b.addEventListener('click', () => caixa.close()));
      caixa.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); lbIr(lbIndice + 1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); lbIr(lbIndice - 1); }
      });
      /* Tocar no escuro à volta da fotografia fecha; tocar na fotografia não. */
      lbPista.addEventListener('click', (e) => { if (e.target.tagName === 'LI') caixa.close(); });
      /* Ao fechar, a galeria da ficha fica na fotografia onde a pessoa estava. */
      caixa.addEventListener('close', () => { ir(lbIndice, 'auto'); marcar(lbIndice); });
    }
  }

  /* ------------------------------------------------------------------------
     5. A barra de contacto do telemóvel, na ficha, só aparece quando os botões
        do painel saem do ecrã. Com eles à vista, seria o mesmo botão duas vezes.
  ------------------------------------------------------------------------ */
  const barra = $('#barra-fixa');
  const accoes = $('.painel__accoes');
  if (barra && accoes && 'IntersectionObserver' in window) {
    /* A margem de cima desconta o cabeçalho pegajoso: atrás dele os botões já
       não se vêem, mas para o observador ainda estavam no ecrã. */
    const cab = () => Math.round(topo?.getBoundingClientRect().height || 0);
    new IntersectionObserver(([e]) => {
      barra.classList.toggle('barra-fixa--escondida', e.isIntersecting || e.boundingClientRect.top > innerHeight);
    }, { rootMargin: `-${cab()}px 0px 0px 0px` }).observe(accoes);
  }

  /* ------------------------------------------------------------------------
     6. Partilhar uma viatura: a folha de partilha do telemóvel, ou copiar a
        ligação no computador. Sem nenhuma das duas, o botão nem aparece.
  ------------------------------------------------------------------------ */
  const partilhar = $('#partilhar');
  if (partilhar) {
    const dadosP = { title: partilhar.dataset.titulo, url: partilhar.dataset.url };
    const rot = partilhar.lastChild;
    if (navigator.share) {
      partilhar.hidden = false;
      partilhar.addEventListener('click', () => navigator.share(dadosP).catch(() => {}));
    } else if (navigator.clipboard) {
      partilhar.hidden = false;
      rot.textContent = 'Copiar ligação';
      partilhar.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(dadosP.url); rot.textContent = 'Ligação copiada'; }
        catch { rot.textContent = 'Não foi possível copiar'; }
        setTimeout(() => { rot.textContent = 'Copiar ligação'; }, 2200);
      });
    }
  }

  /* ------------------------------------------------------------------------
     7. Retoma e procura pelo WhatsApp.

     O formulário não envia nada a ninguém: compõe a mensagem e abre o WhatsApp
     de quem está a ver, que é quem decide mandá-la. Sem JavaScript, o próprio
     formulário abre o WhatsApp com uma mensagem genérica.
  ------------------------------------------------------------------------ */
  $$('form[data-pedido]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const numero = new URL(f.action).pathname.replace(/\D/g, '');
    const val = (n) => (f.elements[n]?.value || '').trim();
    const digitos = (n) => val(n).replace(/\D/g, '');
    let texto;
    if (f.dataset.pedido === 'retoma') {
      const partes = [val('carro'), digitos('ano') && `de ${digitos('ano')}`, digitos('km') && `com ${NF.format(Number(digitos('km')))} km`].filter(Boolean);
      texto = `Olá! Gostava de uma avaliação do meu carro para retoma: ${partes.join(', ')}.`;
    } else {
      const ate = digitos('orcamento') ? `, até ${NF.format(Number(digitos('orcamento')))} €` : '';
      texto = `Olá! Procuro ${val('carro')}${ate}. Podem ajudar?`;
    }
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  }));

  /* ------------------------------------------------------------------------
     8. «Aberto agora». Lê o horário estruturado que o gerador escreveu e a hora
        de Lisboa, seja qual for o fuso de quem está a ver. Marca a linha de hoje
        na tabela. É o horário habitual — feriados não estão lá.
  ------------------------------------------------------------------------ */
  const DIAS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DIAS_PT = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  $$('.horario[data-horario]').forEach((dl) => {
    let regras;
    try { regras = JSON.parse(dl.dataset.horario); } catch { return; }
    const partes = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Lisbon', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    const hoje = DIAS_EN.indexOf(partes.weekday);
    const agora = `${partes.hour}:${partes.minute}`;
    const intervalo = (d) => regras.find((r) => r.dias.includes(DIAS_EN[d]));

    for (const linha of $$('div', dl)) {
      const t = $('dt', linha).textContent.toLowerCase();
      const nomes = DIAS_PT.filter((n) => t.includes(n)).map((n) => DIAS_PT.indexOf(n));
      let cobre = nomes.includes(hoje);
      if (/ a /.test(t) && nomes.length === 2) {
        const [a, b] = nomes.sort((x, y) => t.indexOf(DIAS_PT[x]) - t.indexOf(DIAS_PT[y]));
        cobre = a <= b ? hoje >= a && hoje <= b : hoje >= a || hoje <= b;
      }
      linha.classList.toggle('hoje', cobre);
    }

    const estado = dl.nextElementSibling;
    if (!estado?.classList.contains('estado-agora') || hoje < 0) return;
    const r = intervalo(hoje);
    let texto, aberto = false;
    if (r && agora >= r.abre && agora < r.fecha) { aberto = true; texto = `Aberto agora · fecha às ${r.fecha}`; }
    else if (r && agora < r.abre) texto = `Fechado · abre hoje às ${r.abre}`;
    else {
      for (let k = 1; k <= 7; k++) {
        const d = (hoje + k) % 7;
        const prox = intervalo(d);
        if (prox) {
          texto = `${r ? 'Fechado' : 'Hoje só por marcação'} · abre ${k === 1 ? 'amanhã' : `${DIAS_PT[d]}${d >= 1 && d <= 5 ? '-feira' : ''}`} às ${prox.abre}`;
          break;
        }
      }
    }
    if (!texto) return;
    estado.textContent = texto;
    estado.classList.toggle('estado-agora--aberto', aberto);
    estado.hidden = false;
  });

  /* ------------------------------------------------------------------------
     9. Mapa só depois de autorizado.

     O embed do Google instala cookies mal é carregado, e o consentimento tem de
     ser prévio (artigo 5.º da Lei 41/2004). O endereço vive num atributo e só se
     transforma em <iframe> depois do clique. As duas funções ficam cá fora
     porque o aviso de cookies também as usa.
  ------------------------------------------------------------------------ */
  const CHAVE_MAPA = 'na:mapa';
  let carregarMapa = null;
  let descarregarMapa = null;
  const mapa = $('#mapa');
  if (mapa) {
    const aviso = $('#mapa-aviso');
    const retirar = $('#btn-mapa-retirar');
    carregarMapa = () => {
      if ($('iframe', mapa)) return;
      const f = document.createElement('iframe');
      f.src = mapa.dataset.mapa;
      f.title = 'Mapa com a localização do stand NewAuto, em Paços de Brandão';
      f.loading = 'lazy';
      f.referrerPolicy = 'no-referrer-when-downgrade';
      f.allowFullscreen = true;
      mapa.appendChild(f);
      if (aviso) aviso.hidden = true;
      if (retirar) retirar.hidden = false;
    };
    /* Retirar o consentimento tem de ser tão fácil como dá-lo (RGPD, art. 7.º
       n.º 3): o iframe sai mesmo, não basta escondê-lo. */
    descarregarMapa = () => {
      $('iframe', mapa)?.remove();
      if (aviso) aviso.hidden = false;
      if (retirar) retirar.hidden = true;
    };
    $('#btn-mapa')?.addEventListener('click', () => { guardar(CHAVE_MAPA, '1'); carregarMapa(); });
    /* «Deixar de carregar o mapa»: apaga a autorização e tira o iframe na hora;
       o foco vai para o botão que o volta a carregar. */
    retirar?.addEventListener('click', () => { esquecer(CHAVE_MAPA); descarregarMapa(); $('#btn-mapa')?.focus(); });
    if (lido(CHAVE_MAPA) === '1') carregarMapa();
  }

  /* ------------------------------------------------------------------------
     O que está fixo em baixo sai de cena quando chega o rodapé, em vez de a
     página ganhar espaço vazio por baixo dele: a barra de contacto da ficha
     (no telemóvel) logo que o rodapé, que tem os mesmos contactos, lhe chega;
     o aviso de cookies quando a última linha (as ligações legais e o Livro de
     Reclamações) lhe passa por baixo. Voltam ao subir.
  ------------------------------------------------------------------------ */
  const rodape = $('.rodape');
  const ultimaLinha = $('.rodape__legal');
  const fimDoRodape = () => {
    if (!rodape || !ultimaLinha) return;
    const alto = innerHeight;
    // onde o fixo fica quando está à vista (pode estar a meio de deslizar)
    const topoDe = (el) => alto - el.offsetHeight - (parseFloat(getComputedStyle(el).bottom) || 0);
    const bf = $('#barra-fixa');
    if (bf && bf.offsetHeight) bf.classList.toggle('no-fim', rodape.getBoundingClientRect().top < topoDe(bf));
    const ck = $('#cookies');
    if (ck && !ck.hidden) {
      const r = ultimaLinha.getBoundingClientRect(), q = ck.getBoundingClientRect();
      ck.classList.toggle('no-fim', r.top < alto && r.bottom > topoDe(ck) && r.left < q.right && r.right > q.left);
    }
  };
  addEventListener('scroll', fimDoRodape, { passive: true });
  addEventListener('resize', fimDoRodape);
  if ('ResizeObserver' in window) new ResizeObserver(fimDoRodape).observe(document.body);
  fimDoRodape();

  /* ------------------------------------------------------------------------
     10. Aviso de cookies. Este site não instala nenhum; a única coisa que
         precisa de consentimento é o mapa. Aceitar carrega-o (ou deixa-o
         autorizado); recusar retira a autorização. Os dois custam um clique.
  ------------------------------------------------------------------------ */
  const cookies = $('#cookies');
  if (cookies) {
    const CHAVE = 'na:aviso';
    /* No fim da página, o aviso não pode tapar o botão do Livro de Reclamações
       (nem nada do rodapé): sai de cena quando a última linha lhe chega
       (fimDoRodape, mais acima). */
    const mostrar = (sim) => {
      cookies.hidden = !sim;
      if (sim) fimDoRodape();
    };
    if (!lido(CHAVE)) setTimeout(() => mostrar(true), 700);
    $$('[data-cookies]', cookies).forEach((b) => b.addEventListener('click', () => {
      const aceitou = b.dataset.cookies === 'aceitar';
      guardar(CHAVE, b.dataset.cookies);
      if (aceitou) { guardar(CHAVE_MAPA, '1'); carregarMapa?.(); }
      else { esquecer(CHAVE_MAPA); descarregarMapa?.(); }
      mostrar(false);
    }));
    /* «Preferências de cookies», no rodapé de cada página: volta a mostrar o
       aviso, para quem aceitou poder recusar (e o contrário). */
    $$('[data-cookies-abrir]').forEach((b) => b.addEventListener('click', () => {
      mostrar(true);
      $('[data-cookies]', cookies)?.focus();
    }));
  }

  /* ------------------------------------------------------------------------
     11. A faixa das marcas gira sozinha — pedido do cliente —, mas só quando
         não cabem todas. Com sete marcas num ecrã largo, uma fila parada que
         se lê de uma vez é melhor do que uma que foge.

     PORQUE É QUE A FAIXA TRAVAVA. O `scrollLeft` de um contentor só assenta em
     pixéis inteiros; somar meio pixel a um valor lido do DOM fazia uns quadros
     não andar e outros saltar. A posição vive aqui, em vírgula flutuante: a parte
     inteira vai no `scrollLeft` e a fracção num `translateX` da pista.

     Os clones levam `aria-hidden` e `tabindex="-1"` — existem para os olhos.
     Movimento em JavaScript e não em CSS: a regra de `prefers-reduced-motion`
     encurta as animações sem as parar, e numa infinita isso só a acelerava.
  ------------------------------------------------------------------------ */
  const fila = $('#marcas');
  const pistaM = $('#marcas-pista');
  if (fila && pistaM && pistaM.children.length) {
    const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)');
    const originais = [...pistaM.children];
    let larguraGrupo = 0;
    let pos = 0;
    let gira = false;

    function preparar() {
      for (const el of [...pistaM.children]) if (el.dataset.clone) el.remove();
      pistaM.style.transform = '';
      fila.classList.remove('marcas--cabe');
      const gap = parseFloat(getComputedStyle(pistaM).columnGap) || 0;
      larguraGrupo = originais.reduce((a, el) => a + el.getBoundingClientRect().width, 0) + gap * originais.length;
      const disponivel = fila.clientWidth - parseFloat(getComputedStyle(fila).paddingLeft) * 2;
      gira = larguraGrupo - gap > disponivel && !menosMovimento.matches;
      if (!gira) {
        if (larguraGrupo - gap <= disponivel) fila.classList.add('marcas--cabe');
        fila.scrollLeft = 0;
        return;
      }
      const preciso = larguraGrupo + fila.clientWidth;
      let copias = 0;
      while (larguraGrupo * (copias + 1) < preciso && copias < 12) {
        for (const el of originais) {
          const c = el.cloneNode(true);
          c.dataset.clone = '1';
          c.setAttribute('aria-hidden', 'true');
          c.querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', '-1'));
          pistaM.appendChild(c);
        }
        copias++;
      }
      pos = fila.scrollLeft;
    }

    let sobre = false;
    let visivel = true;
    let ultimo = 0;
    const VELOCIDADE = 32;
    function passo(agoraT) {
      if (!ultimo) ultimo = agoraT;
      const dt = Math.min((agoraT - ultimo) / 1000, 0.05);
      ultimo = agoraT;
      if (gira && !sobre && visivel && larguraGrupo > 0) {
        pos += VELOCIDADE * dt;
        if (pos >= larguraGrupo) pos -= larguraGrupo;
        const inteiro = Math.floor(pos);
        fila.scrollLeft = inteiro;
        pistaM.style.transform = `translateX(${-(pos - inteiro).toFixed(3)}px)`;
      }
      requestAnimationFrame(passo);
    }
    fila.addEventListener('pointerenter', () => { sobre = true; });
    fila.addEventListener('pointerleave', () => { sobre = false; });
    fila.addEventListener('focusin', () => { sobre = true; });
    fila.addEventListener('focusout', () => { sobre = false; });
    fila.addEventListener('pointerdown', () => { sobre = true; });
    addEventListener('pointerup', () => { sobre = false; });
    fila.addEventListener('scroll', () => { if (sobre) pos = fila.scrollLeft; }, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visivel = e.isIntersecting; }).observe(fila);
    let reagendado;
    addEventListener('resize', () => { clearTimeout(reagendado); reagendado = setTimeout(preparar, 150); });
    menosMovimento.addEventListener('change', preparar);
    document.fonts?.ready.then(preparar);
    preparar();
    requestAnimationFrame(passo);
  }
})();

/* ——— assinatura-r-digital 1.5.0: vem de ~/Websites/_ferramentas/assinatura-r-digital; atualiza-se com o instalar.mjs de lá ——— */
/* No iPhone, por trás da barra do Safari vê-se a página até ao fundo do ecrã; por baixo do fim dela, só a cor de fundo da página: a faixa parecia cortada.
   Ao chegar devagar, o fundo da página passa a ser o da faixa, e a cor de sempre fica por cima dele, numa imagem lisa: à vista não muda nada, e por baixo
   da faixa a cor segue. Mas o Safari mostra o fundo em tudo o que ainda não pintou, e mudá-lo obriga-o a pintar tudo: num impulso, o ecrã ficava escuro 0,1 s.
   Por isso, num impulso até ao fim, e com a página parada nele, a cor vem de uma tira fixa de 12 px, que o Safari estica até ao fundo do ecrã.
   Nos outros programas do iPhone, e com ele deitado, em que os lados também mostram o fundo, há só a tira, que entra quando a faixa a tapa. Por baixo da
   faixa vai mais um bocado da mesma cor, que só se vê no ressalto. Num rodapé em cartão não faz nada.
   Em todos os aparelhos, o <html> tem a classe assinatura-rd-rodape enquanto o rodapé está no ecrã, e assinatura-rd-vista enquanto está a faixa: com a
   primeira sai a barra de compra, com a segunda desviam-se os botões. O ponto e vírgula do princípio separa-o do que o site tiver antes. */
;(function () {
  var html = document.documentElement, body = document.body, faixa = document.querySelector('.assinatura-rd'), rodape, safari, tira, cauda, cimo, pagina = '', escrito, fechada = false, posta = false, dentro = false,
    suja = false, olhou = -1e3, prazo = 0, vez, desce = false, calmo = true, pressa = 0, sobe = 0, toques, andou, dedo, passos = [[0, 0]], seguidas = 0, impulso = 0, partida = 0, tocou = 0, entrada = 0, vem, calma,
    capa, menu, corDoMenu, atento, quadro, espera;
  if (!faixa || !window.IntersectionObserver) return;
  rodape = faixa.closest('footer') || faixa;
  function diz(quem, classe) { new IntersectionObserver(function (es) { html.classList.toggle(classe, es[es.length - 1].isIntersecting); }).observe(quem); }
  diz(faixa, 'assinatura-rd-vista');
  if (!window.CSS || !CSS.supports('-webkit-touch-callout', 'none')) return diz(rodape, 'assinatura-rd-rodape'); // no iPhone é o ver() que a põe
  safari = /iPhone.+Version\/(2[6-9]|[3-9]\d)\./.test(navigator.userAgent); // o Safari com a barra por cima da página: desde o iOS 26
  // a cor de um elemento tal como se vê: o véu dele por cima do que tiver atrás
  function cor(e) {
    var soma = [0, 0, 0], falta = 1, c, n, k, i;
    for (; falta > .001; e = e && e.parentElement) {
      c = e === body && pagina || (e ? getComputedStyle(e).backgroundColor : 'rgb(255, 255, 255)');
      n = (c.match(/[\d.]+(?:e-?\d+)?/g) || []).map(Number); k = /^rgb/.test(c) ? 1 : /^color\(srgb /.test(c) ? 255 : 0;
      if (!k || n.length < 3) return '';
      if (n.length < 4) n[3] = 1;
      for (i = 0; i < 3; i++) soma[i] += n[i] * k * n[3] * falta;
      falta *= 1 - n[3];
    }
    return 'rgb(' + soma.map(Math.round).join(', ') + ')';
  }
  // o que está preso a uma altura do ecrã, de lado a lado: é a meio dela que o Safari lê
  function largo(e) { return e.offsetWidth >= innerWidth * .9; }
  function preso(e) { return largo(e) && /fixed|sticky/.test(getComputedStyle(e).position); }
  function presoEm(y) { for (var e = document.elementFromPoint(innerWidth / 2, y); e; e = e.parentElement) if (e !== tira && preso(e)) return e; }
  // A faixa da hora é ele que a pinta, com a cor do que estiver preso no cimo. Mas se essa cor for meio transparente, ou se houver desfoque, entra nela a do
  // fundo da página: enquanto essa for a da faixa, uma peça que não se vê, por cima do cabeçalho, dá-lhe a cor que lá estava. Por baixo de um menu aberto, não.
  // Num cabeçalho sem cor nenhuma ele não a pinta (vê-se a página a passar), e a peça não entra
  function doCimo() {
    var e = document.elementFromPoint(innerWidth / 2, 4), z = 'auto', turva, c, s;
    if (!presoEm(4)) e = [].find.call(document.querySelectorAll('header'), function (h) { var r = h.getBoundingClientRect(); return preso(h) && r.top < 4 && r.bottom > 4; }); // não se deixa tocar
    for (;; e = e.parentElement) {
      if (!e || e === body) return;
      s = getComputedStyle(e);
      if ((s.backdropFilter || s.webkitBackdropFilter || 'none') !== 'none') turva = true;
      else if (!c && largo(e) && !/, 0\)$/.test(s.backgroundColor)) c = e;
      if ((turva || c) && preso(e)) break;
    }
    if (!turva && /^rgb\(/.test(getComputedStyle(c).backgroundColor)) return;
    cimo.style.backgroundColor = cor(turva ? body : c);
    for (; e; e = e.parentElement) if ((s = getComputedStyle(e).zIndex) !== 'auto') z = s;
    cimo.style.zIndex = z; cimo.style.display = 'block';
  }
  // Por baixo do fim da página o Safari mostra a cor do <body> por cima da do <html>, e às imagens não liga: por isso a cor de sempre passa a imagem, no
  // <html>, que fica atrás de tudo
  function fundo(c) {
    var i = getComputedStyle(html).backgroundImage, d = c && cor(body), h = html.style, b = body.style;
    if (!c === !pagina || c && !d) return;
    cimo.style.display = 'none';
    if (c) { doCimo(); escrito = [h.backgroundColor, h.backgroundImage, b.backgroundColor]; }
    pagina = d;
    h.backgroundColor = c || escrito[0]; b.backgroundColor = c ? 'transparent' : escrito[2];
    h.backgroundImage = c ? (i === 'none' ? '' : i + ', ') + 'linear-gradient(' + d + ', ' + d + ')' : escrito[1];
  }
  // A tira entra na página e sai dela (display), e não só da vista: o Safari só torna a ler o que está fixo na borda de baixo quando uma peça fixa entra ou sai
  function por(c) {
    tira.style.display = 'none';
    if (!c) return;
    tira.getBoundingClientRect(); tira.style.backgroundColor = c; tira.style.display = 'block';
  }
  function presa() { return !!presoEm(innerHeight - 4); }
  // Uma barra de compra ou um aviso que saem a deslizar continuam a existir, e o Safari guardava a cor deles por trás da barra dele. Com o sítio livre, e fora
  // do ressalto (onde não lê), a tira entra um instante com a cor do que lá está a passar e sai: ele larga a cor, e torna a ver-se a página. Se ela for a
  // caminho do fim num impulso, espera: a tira vai entrar para ficar, e faz o mesmo
  function larga() {
    cancelAnimationFrame(vez); if (!posta) por(''); prazo = performance.now() + 2000;
    vez = requestAnimationFrame(function tenta() {
      if (!dentro || posta) return;
      if (presa() || pressa > 4 && entrada < 1 / 0 || scrollY > html.scrollHeight - innerHeight + .5) { if (performance.now() < prazo) vez = requestAnimationFrame(tenta); return; }
      por(cor([faixa, rodape].filter(function (e) { return e.getBoundingClientRect().top < innerHeight + 30; })[0] || body));
      vez = requestAnimationFrame(function () { if (posta) return; por(''); suja = presa(); if (suja) vez = requestAnimationFrame(tenta); });
    });
  }
  // De pé, no Safari, de onde vem a cor: 1 do fundo da página, 2 da tira, 0 de lado nenhum. Até 4 px por ms é o fundo, que só muda com o rodapé a entrar (ou
  // um pouco antes, se ele for baixo): o que aparece por pintar enquanto o Safari pinta tudo outra vez já é o rodapé, e não a página clara
  function sitio(falta, vista, ressalta) {
    var ja = posta ? 2 : pagina ? 1 : 0, livre = scrollY > 0 || !scrollY && (calmo || desce); // em cima, ao puxar a página para baixo, também se vê o fundo
    if (ressalta) return ja || 1; // aqui o Safari não lê a tira: não se troca nada
    if (calmo) return falta > 160 ? 0 : falta > 1 && livre ? 1 : 2;
    if (desce) return ja || (pressa > 4 ? performance.now() > entrada ? 2 : 0 : vista || falta < pressa * 150 + 130 ? 1 : 0);
    // a subir devagar, já é o fundo; num impulso, é a tira até o fim da página sair de trás da barra
    return !ja || falta > 160 ? 0 : livre && sobe < (posta ? .5 : 2) ? 1 : falta < 120 ? 2 : 0;
  }
  function ver() {
    var f = faixa.getBoundingClientRect(), topo = rodape.getBoundingClientRect().top, alto = html.scrollHeight, dePe = safari && innerHeight > innerWidth, t = performance.now(), tapada = f.top <= innerHeight - 11.5, c,
      fecha = f.bottom + scrollY >= alto - 1 && f.width >= html.clientWidth - 1, // a faixa tem de fechar a página, de lado a lado
      lugar = !fecha ? 0 : dePe ? sitio(f.bottom - innerHeight, topo - pressa * 40 < innerHeight, scrollY > alto - innerHeight + .5) : tapada ? 2 : 0, quer = lugar > 1,
      entra = dePe && quer || topo - pressa * 120 < innerHeight && (dentro || !dePe || pressa <= 4 || entrada === 1 / 0); // com a tira a caminho, é quando ela entrar
    if (safari && !suja && (entra !== dentro || t - olhou > 250)) { olhou = t; suja = presa(); }
    if (entra !== dentro) { // já, e não quando o observador avisar: a barra de compra tem de largar o sítio antes de o Safari ler
      html.classList.toggle('assinatura-rd-rodape', dentro = entra);
      if (suja && entra) larga();
    }
    c = fecha ? cor(faixa) : '';
    fundo(lugar === 1 ? c : '');
    if (fecha !== fechada || quer !== posta) { cauda.style.color = c; cauda.style.display = c ? 'block' : 'none'; } // a cauda está sempre posta: a meio de um impulso, o Safari já não a mostrava a tempo
    fechada = fecha;
    if (quer === posta) return;
    posta = quer; por(quer ? c : '');
    if (safari && !quer) { suja = presa(); if (suja && dentro) larga(); }
  }
  function peca(nome, onde) { var e = document.createElement('i'); e.className = 'assinatura-rd__' + nome; e.setAttribute('aria-hidden', 'true'); e.style.display = 'none'; return onde.appendChild(e); }
  tira = peca('tira', faixa); cauda = peca('cauda', faixa); cimo = peca('cimo', body);
  new IntersectionObserver(ver, { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] }).observe(rodape);
  addEventListener('resize', ver);
  // Num impulso forte, o Safari só diz por onde vai a página de 100 em 100 ms, ou menos vezes ainda: a primeira notícia já vinha do fim. Por isso conta-se com a
  // pressa e faz-se a conta às horas: um impulso a tantos px por ms ainda anda 499 vezes isso, sempre a abrandar. A tira entra com o rodapé, mas nunca mais de
  // 0,2 s nem menos de 0,11 s antes de a página chegar ao fim. Se afinal ela parar antes, volta tudo atrás; acabado de largar o dedo espera-se mais, que com o
  // telemóvel ocupado ela pode demorar a mexer-se
  function corre(v, largou) {
    var t = performance.now(), x, fim;
    function hora(d) { return d <= 0 ? t : d < x ? t + Math.log(x / (x - d)) * 499 : 1 / 0; } // a que horas já terá andado d px
    calmo = false; pressa = Math.max(0, Math.min(v, 12)); sobe = Math.max(0, -v); x = pressa * 499; fim = hora(faixa.getBoundingClientRect().bottom - innerHeight);
    entrada = Math.max(fim - 200, Math.min(fim - 110, hora(rodape.getBoundingClientRect().top - innerHeight)));
    ver(); clearTimeout(vem); clearTimeout(calma);
    if (entrada > t && entrada < t + 300) vem = setTimeout(ver, entrada - t + 5); // mais do que isto sem notícias é a página que ainda não arrancou
    calma = setTimeout(function () { clearTimeout(vem); calmo = true; pressa = sobe = 0; ver(); }, Math.abs(v) > 1 ? largou ? 1000 : 400 : 200);
  }
  // Sem dedo há pouco tempo, é a própria página que anda: ao deslizar, com um link do menu, avisa a cada desenho; um salto de uma vez só não tem pressa.
  // A pressa mede-se em 60 ms, ou na última notícia se vier de mais longe: entre duas seguidas, um atraso do telemóvel fazia-a parecer metade, ou o dobro.
  // Depois de um impulso do dedo há uma conta mais segura, que não depende das horas: por cada 499 px andados perdeu 1 px por ms. Vale a maior das duas
  addEventListener('scroll', function () {
    var t = performance.now(), u = passos[passos.length - 1], d = scrollY - u[1], w = impulso - (scrollY - partida) / 499, a, v;
    passos = passos.filter(function (x) { return x === u || t - x[0] < 60 && (u[1] - x[1]) * d > 0; }).concat([[t, scrollY]]);
    a = passos[0]; v = (scrollY - a[1]) / Math.max(16, Math.min(t - a[0], calmo ? 100 : 400)); // parada, não se sabe quando arrancou
    if (d && !toques && u[1] >= 0 && u[1] <= html.scrollHeight - innerHeight) desce = d > 0; // o regresso de um ressalto não conta
    if (!toques && t - Math.max(u[0], tocou) > 1500) dedo = false;
    seguidas = t - u[0] < 40 ? seguidas + 1 : 0;
    if (d && (dedo || seguidas > 1)) corre(w * impulso > 0 && w / v > 1 ? w : v); else ver();
  }, { passive: true });
  if (safari) ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (nome, i) {
    addEventListener(nome, function (e) {
      var y = i < 2 ? e.touches[0].clientY : 0, d, a; // o clientY, que é a posição do dedo no ecrã: o pageY e o screenY andam com a página
      if (i < 1) { toques = []; andou = false; dedo = true; impulso = 0; }
      if (i < 2) {
        toques = (toques || []).concat([[e.timeStamp, y]]).slice(-6); d = toques[0][1] - y;
        if (Math.abs(d) <= 10) return; // um dedo a tremer
        andou = true; desce = d > 0;
      }
      a = (toques || []).filter(function (x) { return e.timeStamp - x[0] < 100; }); if (i > 1) toques = null; tocou = performance.now(); partida = scrollY;
      dedo = i < 2 || i < 3 && andou; // um toque num link não é impulso: o salto que se segue é da própria página
      impulso = dedo && a[1] ? (a[0][1] - a[a.length - 1][1]) / Math.max(16, e.timeStamp - a[0][0]) : 0;
      if (andou) corre(impulso, i > 1);
    }, { passive: true });
  });
  // Um menu que vai de cima a baixo do ecrã fica com a cor que o Safari já tiver para a borda de baixo, em vez de lhe dar a dele: aberto no fim da página, ficava
  // por baixo dele uma barra da cor da faixa. E se só mudar de sítio ou de opacidade, sem entrar na página nem sair dela, o Safari nem torna a ler. Por isso,
  // depois de cada toque olha-se para a borda e, no desenho em que o menu lá chega, entra por cima dele uma peça da cor dele, que não se vê nem se deixa tocar:
  // a essa o Safari lê-a sempre. Quando o menu já não se vê, a peça sai, e ele torna a ler o que lá estava.
  // O visto() diz se um menu chega à borda, a meio dela, e se tem mais do que tanto de opacidade. O elementFromPoint não chega para isso: num <dialog>, também dá
  // com o véu que ele põe à volta, e não dá com um menu que, ao fechar, já não se deixa tocar
  function visto(e, tanto) {
    var r = e.getBoundingClientRect(), s = getComputedStyle(e), x = innerWidth / 2, y = innerHeight - 4;
    if (r.left > x || r.right < x || r.top > y || r.bottom < y || s.visibility !== 'visible') return;
    if (s.clipPath !== 'none' && s.pointerEvents !== 'none' && !e.contains(document.elementFromPoint(x, y))) return; // um que se feche em círculo larga a borda antes de sair
    for (y = 1; e; e = e.parentElement) y *= getComputedStyle(e).opacity;
    return y > tanto;
  }
  function alto(e) { return e.offsetHeight > innerHeight * .8; }
  function tapa() {
    for (var e = document.elementFromPoint(innerWidth / 2, innerHeight - 4), c, s; e; e = e.parentElement) {
      s = getComputedStyle(e);
      if (!c && e.offsetWidth > innerWidth / 2 && /^rgb\(|^color\([^/]+$|[,/] 0?\.9\d*\)$/.test(s.backgroundColor)) c = e; // um véu, que deixa ver a página, não conta
      // preso ao ecrã, ou pendurado de um cabeçalho que o está; uma secção que pare a meio da página (sticky, da altura do ecrã) não é um menu
      if (c && (s.position === 'fixed' || s.position === 'sticky' && !alto(e) && alto(c))) return (alto(e) || alto(c)) && visto(c, .5) && { menu: c, cor: cor(c) };
    }
  }
  // Por cima de um <dialog> só fica o que está dentro dele (um popover também ficaria, mas o Safari não o lê). O estilo vai aqui, para o do menu não lhe chegar
  function cobre(c) {
    corDoMenu = c;
    if (capa) capa.remove();
    if (!c) return;
    capa = peca('capa', menu.closest('dialog') || body);
    capa.style.cssText = ['all:initial', 'position:fixed', 'inset:auto 0 0', 'z-index:2147483647', 'height:12px', 'pointer-events:none', '-webkit-background-clip:text', 'background-clip:text', 'background-color:' + c, ''].join('!important;');
  }
  function olha() {
    var t = tapa();
    if (t && t.cor) { if (t.menu !== menu || t.cor !== corDoMenu) { menu = t.menu; cobre(t.cor); } } else if (menu && !visto(menu, .05)) { menu = null; cobre(''); }
    clearTimeout(espera); cancelAnimationFrame(quadro);
    if (performance.now() < atento) quadro = requestAnimationFrame(olha); else if (menu) espera = setTimeout(olha, 150); // com ele aberto, para o caso de se fechar sem um toque
  }
  if (safari) addEventListener('click', function () { atento = performance.now() + 1500; cancelAnimationFrame(quadro); quadro = requestAnimationFrame(olha); }, true);
  // acabou de sair o que estava fixo por cima: o Safari tem de tornar a ler
  addEventListener('transitionend', function (e) {
    var q = e.target;
    if (q.nodeType !== 1 || getComputedStyle(q).position !== 'fixed') return;
    if (posta) por(cor(faixa));
    else if (safari && q.offsetWidth >= innerWidth * .9 && q.getBoundingClientRect().top > innerHeight / 2) { suja = true; larga(); }
  });
})();
/* ——— fim da assinatura-r-digital ——— */
