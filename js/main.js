const canvas = document.querySelector('canvas');
const judul = document.querySelector('h1');
const kucing = document.querySelector('.kucing');
const links = [...document.querySelectorAll('nav a')];
const bagian = links.map(a => document.querySelector(a.hash));
const daftar = document.querySelector('#proyek ul');
const nama = [...daftar.querySelectorAll('h3 a')], isi = daftar.querySelector('p');
const akar = document.documentElement;
const tombol = document.querySelector('#gerak'), tombolBahasa = document.querySelector('#bahasa');
const kata = {
  id: { nyalakan: 'Nyalakan animasi', matikan: 'Matikan animasi', bahasa: 'ID / EN, ganti ke bahasa Inggris', kucing: 'Gambar kucing hitam dengan bola benang. Matanya mengikuti kursor.' },
  en: { nyalakan: 'Turn on animation', matikan: 'Turn off animation', bahasa: 'ID / EN, switch to Indonesian', kucing: 'Drawing of a black cat with a ball of yarn. Its eyes follow the cursor.' },
};
console.assert(bagian.every(Boolean), 'ada tautan nav tanpa bagian');
console.assert(SHADER.includes(`proyek[${nama.length}]`), 'jumlah proyek di laut.js beda dengan di halaman');

const kabel = { ulur: 1 }; 
const lentera = { x: innerWidth * .7, y: innerHeight * .4 };
const tuju = { ...lentera };
let jalan, lenis, idFrame, skala = 1, rataan = 1 / 60, dipegang = false, mulaiMs, gulirMs = -1e3, runtut = false, lalu = 0, laju = 0, scrollLalu = scrollY;
let gambar = () => {}, lukisNama = () => {}, lepasLalu = 0;

const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
if (gl) siapkan(); else canvas.remove();

function siapkan() {
  const prog = gl.createProgram();
  for (const [jenis, sumber] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0, 1); }'], [gl.FRAGMENT_SHADER, SHADER]]) {
    const sh = gl.createShader(jenis);
    gl.shaderSource(sh, sumber); gl.compileShader(sh); gl.attachShader(prog, sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
  }
  gl.linkProgram(prog);
  const mati = () => {
    canvas.remove();
    gambar = lukisNama = () => {};
    judul.style.visibility = '';
  };
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return mati();
  canvas.addEventListener('webglcontextlost', mati);

  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['layar', 'lampu', 't', 's', 'air', 'gelora', 'batas', 'kucing', 'skala', 'lepas', 'susun', 'ulur', 'proyek', 'lajur'].map(n => [n, gl.getUniformLocation(prog, n)]));

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const fontnya = el => { const g = getComputedStyle(el); return `${g.fontWeight} ${g.fontSize} ${g.fontFamily}`; };
  lukisNama = () => {
    const c = document.createElement('canvas'), ctx = c.getContext('2d');
    c.width = canvas.clientWidth; c.height = canvas.clientHeight;
    ctx.font = fontnya(judul);
    ctx.fillStyle = '#fff';
    const m = ctx.measureText('A');
    const garisDasar = judul.offsetTop + (judul.offsetHeight + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
    for (const huruf of judul.children) {
      ctx.font = fontnya(huruf);
      ctx.fillText(huruf.textContent, huruf.offsetLeft, garisDasar);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  };

  gambar = (detik, umur) => {
    const w = canvas.clientWidth, h = canvas.clientHeight, kotak = kucing.getBoundingClientRect();
    const pw = Math.round(w * skala), ph = Math.round(h * skala);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; gl.viewport(0, 0, pw, ph); lukisNama(); }

    const lepas = Math.min(1, Math.max(0, (scrollY / h - .4) / .7));
    if (lepas && !lepasLalu) lukisNama(); 
    lepasLalu = lepas;
    judul.style.visibility = lepas ? 'hidden' : '';

    const pasang = Math.max(0, umur - .7);
    const air = judul.offsetTop + judul.offsetHeight * .72 + h * .65 * Math.exp(-2.1 * pasang) * Math.cos(4 * pasang);

    gl.uniform2f(u.layar, w, h);
    gl.uniform2f(u.lampu, lentera.x, lentera.y);
    gl.uniform1f(u.t, detik);
    gl.uniform1f(u.s, scrollY);
    gl.uniform1f(u.air, air);
    gl.uniform2f(u.gelora, 1 + Math.min(3, laju / h * 1.6) + 3 * Math.exp(-1.3 * pasang), h * .1 * Math.exp(-1.5 * pasang) * Math.sin(5 * pasang));
    const atasProyek = daftar.parentElement.getBoundingClientRect().top + scrollY;
    gl.uniform3f(u.batas, atasProyek - h * .1, atasProyek + h * .3, daftar.getBoundingClientRect().bottom + scrollY);
    gl.uniform3f(u.kucing, kotak.left + kotak.width / 2, kotak.top + scrollY + kotak.height / 2, kotak.width / 2);
    const telinga = kotak.top + scrollY - kotak.height * .3 - h, dasar = akar.scrollHeight - innerHeight - h * .06;
    gl.uniform1f(u.susun, jalan ? Math.min(1, Math.max(0, (scrollY - telinga) / (dasar - telinga))) : 1);
    gl.uniform1f(u.skala, skala);
    gl.uniform1f(u.lepas, lepas);
    gl.uniform1f(u.ulur, jalan ? kabel.ulur : 1);
    gl.uniform2fv(u.proyek, nama.flatMap(n => { const k = n.getBoundingClientRect(); return [k.right + 14, k.top + scrollY + k.height / 2]; }));
    const kiri = isi.getBoundingClientRect().left;
    if (kiri > nama[0].getBoundingClientRect().right) gl.uniform2f(u.lajur, kiri - 40, 14); else gl.uniform2f(u.lajur, w - 15, 5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  document.fonts.ready.then(() => lukisNama());
}

function tebalkan() {
  const huruf = [...judul.children];
  const jarak = huruf.map(h => {
    const k = h.getBoundingClientRect();
    return Math.hypot((lentera.x - k.left - k.width / 2) / (innerWidth * .13), (lentera.y - k.top - k.height * .6) / (innerHeight * .38));
  });
  huruf.forEach((h, i) => h.style.fontWeight = Math.round(100 + 480 * Math.exp(-(jarak[i] ** 2))));
}

function frame(ms) {
  lenis?.raf(ms);
  mulaiMs ??= ms;
  if (!akar.classList.contains('siap')) mulaiMs = ms;
  const dt = Math.min(.1, (ms - lalu) / 1000), detik = jalan ? ms / 1000 : 0;
  lalu = ms;
  if (runtut && ms - mulaiMs > 2500) rataan += (dt - rataan) * .05;
  if (rataan > 1 / 42 && skala > .6) { skala -= .15; rataan = 1 / 60; }
  if (!dipegang) {
    tuju.x = innerWidth * (.6 + .25 * Math.sin(detik * .35));
    tuju.y = innerHeight * (.45 + .2 * Math.sin(detik * .5));
  }
  const ikut = jalan ? 1 - Math.exp(-5.5 * dt) : 1;
  lentera.x += (tuju.x - lentera.x) * ikut;
  lentera.y += (tuju.y - lentera.y) * ikut;
  if (dt) laju += ((jalan ? Math.abs(scrollY - scrollLalu) / dt : 0) - laju) * (1 - Math.exp(-3 * dt));
  scrollLalu = scrollY;
  if (jalan && scrollY <= innerHeight * .4) tebalkan();
  gambar(detik, jalan ? (ms - mulaiMs) / 1000 : 1e3);
  runtut = jalan || ms - gulirMs < 300;
  if (runtut) jadwalkan();
}
function jadwalkan() { cancelAnimationFrame(idFrame); idFrame = requestAnimationFrame(frame); }
const sekali = () => jalan || jadwalkan();

function tulis() {
  const k = kata[akar.lang];
  tombol.textContent = jalan ? k.matikan : k.nyalakan;
  tombolBahasa.setAttribute('aria-label', k.bahasa);
  kucing.setAttribute('aria-label', k.kucing);
  for (const h of document.querySelectorAll('h2')) h.setAttribute('aria-label', h.querySelector(`[lang="${akar.lang}"]`).textContent);
}

function setelGerak(nyala) {
  jalan = nyala;
  akar.dataset.gerak = nyala ? 'nyala' : 'mati';
  tulis();
  lenis?.destroy();
  lenis = nyala ? new Lenis({ anchors: true, smoothKeyboard: true, respectReducedMotion: false }) : null;
  if (!nyala) for (const h of judul.children) h.style.fontWeight = '';
  mulaiMs = undefined;
  jadwalkan();
}
tombol.hidden = tombolBahasa.hidden = false;
tombolBahasa.addEventListener('click', () => {
  akar.lang = akar.lang === 'id' ? 'en' : 'id';
  tulis();
  try { localStorage.bahasa = akar.lang; } catch {}
});
tombol.addEventListener('click', () => {
  setelGerak(!jalan);
  try { localStorage.gerak = akar.dataset.gerak; } catch {}
});
setelGerak(akar.dataset.gerak === 'nyala');
Promise.race([document.fonts.load('100 1em Imbue').catch(() => {}), new Promise(r => setTimeout(r, 3000))]).then(() => { akar.classList.add('siap'); sekali(); });

function pegang(e) { dipegang = true; tuju.x = e.clientX; tuju.y = e.clientY; sekali(); }
addEventListener('pointermove', pegang);
addEventListener('pointerdown', pegang);

function kedalaman() {
  const acuan = innerHeight * scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const atas = bagian.map(b => b.getBoundingClientRect().top);
  const i = Math.max(0, atas.findLastIndex(y => y <= acuan));
  document.body.style.setProperty('--i', i);
  akar.classList.toggle('menyelam', scrollY > judul.offsetTop + judul.offsetHeight);
  links.forEach((a, n) => n === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  sekali();
}
addEventListener('scroll', () => { gulirMs = performance.now(); kedalaman(); }, { passive: true });
new ResizeObserver(() => { lukisNama(); kedalaman(); }).observe(document.body);
