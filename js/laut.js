// Seluruh pemandangan digambar satu shader. Koordinat y selalu turun; "dokumen" = ikut scroll, "layar" = tetap.
const SHADER = `
precision highp float;
uniform vec2 layar, lampu;   // ukuran layar, posisi lentera (px layar)
uniform float t, s, air;     // waktu, scroll, garis air (px dokumen)
uniform vec2 gelora;         // x: tinggi ombak, y: kemiringan air
uniform vec3 batas;          // y dokumen: HP pertama, puncak menara rak, kaki rak (ujung daftar proyek)
uniform vec3 kucing;         // x, y (px dokumen), jari-jari kepala
uniform float skala;         // resolusi kanvas dibanding px CSS
uniform float lepas;         // 0 nama utuh, 1 nama sudah jadi pasir
uniform float susun;         // 0 kucing masih butiran yang tersebar, 1 sudah utuh
uniform float ulur;          // 0 kabel belum keluar, 1 sampai ke bola benang
uniform vec2 proyek[6];      // ujung kanan tiap nama proyek (px dokumen); jumlahnya dicocokkan main.js
uniform vec2 lajur;          // x kabel pertama saat turun di samping daftar, jarak antar kabel
uniform sampler2D nama;

const vec3 DINGIN = vec3(.55, .66, .72), HANGAT = vec3(.95, .74, .52), JAHE = vec3(.94, .6, .29);
vec2 p, sel, acak;           // piksel ini (px layar), petak butir (ikut halaman), simpangan butir ini (-.5...5)
float y, lentera;            // y dokumen, terang lentera di sini
float terang = 0., kuat = .5; // kerapatan butir, kekuatan butir (redup supaya teks tetap terbaca)
vec3 dasar, warna = DINGIN;

float hash(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
mat2 putar(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
float kotak(vec2 p, vec2 b, float r) { p = abs(p) - b + r; return length(max(p, 0.)) + min(max(p.x, p.y), 0.) - r; }
float garis(vec2 p, vec2 a, vec2 b) { p -= a; b -= a; return length(p - b * clamp(dot(p, b) / dot(b, b), 0., 1.)); }
float segitiga(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 ab = b - a, bc = c - b, ca = a - c;
  float w = sign(ab.x * ca.y - ab.y * ca.x);
  float d = min(garis(p, a, b), min(garis(p, b, c), garis(p, c, a)));
  vec2 u = p - a, v = p - b, q = p - c;
  float dalam = min(min(w * (u.x * ab.y - u.y * ab.x), w * (v.x * bc.y - v.y * bc.x)), w * (q.x * ca.y - q.y * ca.x));
  return dalam > 0. ? -d : d;
}
// Jarak dari jangkar y0 pada lapisan f (f < 1 = jauh, bergerak lebih lambat dari teks)
vec2 lapis(float x0, float y0, float f) {
  return vec2(p.x - x0 + (lampu.x - layar.x * .5) * .03 * f, p.y - layar.y * .5 - (y0 - s - layar.y * .5) * f);
}

// HP yang tenggelam, isinya grafik (Monny) atau daftar tugas (MiawDo)
void hp(float i) {
  float h = hash(vec2(i, 4.)), f = .55 + .6 * h, u = (layar.y * .055 + 26.) * (.6 + f);
  // Diletakkan di sela judul dan keterangan; di layar sempit, di tepi
  vec2 letak = i < .5 ? vec2(.4, .1) : i < 1.5 ? vec2(.55, .5) : vec2(.79, .75);
  if (layar.x < 800.) { if (i > 1.5) return; letak.x = i < .5 ? .84 : .1; }
  vec2 q = putar(.35 * sin(i * 1.9 + .6) + .16 * sin(t * .25 + i)) * lapis(layar.x * letak.x, mix(batas.x, batas.y, letak.y) + 16. * sin(t * .4 + i * 2.), f);
  float d = kotak(q, vec2(.5, 1.) * u, u * .13);
  if (d > 0.) { terang += .2 * exp(-d / u * 5.); return; }
  dasar = vec3(.03, .045, .055); warna = DINGIN; kuat = .5;
  terang = .55 * exp(d * .7);
  if (d > -u * .05) return;
  terang = .3;
  vec2 g = q / u; // -.5...5, -1..1
  if (mod(i, 2.) < .5) {
    float kolom = floor((g.x + .4) / .16), tinggi = .15 + .6 * hash(vec2(kolom, i + 2.));
    if (abs(g.x) < .4 && g.y < .7 && g.y > .7 - tinggi && fract((g.x + .4) / .16) < .7) terang = .85;
    if (abs(g.x) < .3 && abs(g.y + .55) < .06) terang = .75;
  } else {
    float baris = floor((g.y + .7) / .24);
    vec2 b = vec2(g.x + .32, fract((g.y + .7) / .24) * .24 - .12);
    if (baris >= 0. && baris < 6.) {
      if (abs(length(b) - .055) < .014 || (hash(vec2(baris, i)) > .5 && length(b) < .055)) { terang = 1.; warna = HANGAT; }
      if (b.x > .14 && b.x < .3 + .3 * hash(vec2(baris, i + 6.)) && abs(b.y) < .022) terang = .8;
    }
  }
}

// Menara rak server di belakang daftar proyek, lampunya berkedip sendiri-sendiri
void rak(float f, float lebar, float benih) {
  float tinggi = (batas.z - batas.y) * f;
  vec2 q = lapis(benih * 40., batas.z, f);
  if (q.y > 0. || q.y < -tinggi) return;
  float id = floor(q.x / lebar);
  if (hash(vec2(id, benih)) < .3) return;
  vec2 u = vec2(q.x - id * lebar, q.y + tinggi * (.3 + .7 * hash(vec2(id, benih + 5.))));
  float w = lebar * (.5 + .35 * hash(vec2(id, benih + 9.)));
  if (u.x > w || u.y < 0.) return;
  float kabur = smoothstep(0., -layar.y * .5, q.y), tepi = min(min(u.x, w - u.x), u.y);
  vec2 unit = vec2(floor(u.y / 16.), mod(u.y, 16.));
  dasar = mix(dasar, vec3(.022, .032, .04) * (.6 + f * .5), kabur); warna = mix(DINGIN, HANGAT, step(.03, lentera)); kuat = .5;
  terang = (.09 * (1. - f) + .85 * exp(-tepi * .5) + (unit.y < 1.5 ? .24 : 0.)) * kabur * f + lentera * (unit.y < 1.5 ? .4 : 1.1);
  float acak = hash(vec2(unit.x, id + benih)), kolom = floor((u.x - 6.) / 8.);
  if (kolom < 0. || u.x > w - 8. || hash(vec2(unit.x * 7. + kolom, id)) < .8) return;
  if (length(vec2(mod(u.x - 6., 8.) - 4., unit.y - 8.5)) > 1.3 + f * .5) return;
  terang = step(.4, fract(acak * 9. + t * (.04 + acak * .2))) * kabur; kuat = .9;
  warna = acak > .72 ? JAHE : vec3(.7, .84, .9) * (.5 + .4 * f);
}

// Satu kabel per proyek: keluar dari namanya, turun di jalurnya, lalu tergulung jadi bola benang di sebelah kucing
float jariBola() { return kucing.z * .44 * mix(.4, 1., smoothstep(.88, 1., ulur)); }
// Bola bergantung pada kabelnya dan berayun pelan, lebih jauh sehabis digulir
float ayunBola() { return kucing.z * (.05 + .03 * gelora.x) * sin(t * .9); }
vec2 bola() { return kucing.xy + vec2(1.24, 2.04) * kucing.z + vec2(ayunBola(), -jariBola()); }
float jalur(float i, float y) {
  float u = clamp((y - batas.z) / (bola().y - batas.z), 0., 1.);
  float ayun = sin(y * .0034 + i * 2.1 + t * .22) * .03 + sin(y * .0012 + i * 4.) * .04;
  return mix(lajur.x - i * lajur.y + layar.x * ayun * smoothstep(0., .25, u), bola().x - ayunBola() * (1. - u * u) + (2.5 - i) * kucing.z * .055, smoothstep(0., .55, u)); // menepi dulu, supaya lewat di samping kepala kucing
}
void kabel(float i, vec2 a) {
  // Seberapa jauh kabel ini sudah keluar; semuanya sampai di bola saat ulur = 1
  float maju = mix(proyek[0].y, bola().y + 210., ulur) - 120. * hash(vec2(i, 5.)) - a.y;
  if (ulur < 1.) maju = min(maju, (s + layar.y * .82 - a.y) * 3.); // keluar setelah namanya muncul, masuk lagi saat digulir ke atas
  if (maju < 0. || y < a.y - 60. || y > bola().y) return;
  const float R = 26.;
  float x = lajur.x - i * lajur.y, d, sisa, s, benang = smoothstep(.55, .95, (y - batas.z) / (bola().y - batas.z)); // makin dekat bola, kabel makin jadi benang
  if (y > a.y + R) {
    x = jalur(i, y);
    float miring = jalur(i, y + 1.) - x;
    d = abs(p.x + acak.x * benang * kucing.z * .05 - x) / sqrt(1. + miring * miring); sisa = a.y + maju - 90. - y; s = x - a.x + y - a.y;
  } else if (p.x > x - R) {
    d = abs(length(vec2(p.x - x, y - a.y) + vec2(R, -R)) - R); sisa = a.y + maju - 90. - y; s = p.x - a.x + y - a.y;
  } else {
    sisa = mix(a.x, x - R, min(maju / 90., 1.)) - p.x + max(maju - 90., 0.); s = p.x - a.x;
    d = length(vec2(min(s, 0.), y - a.y));
  }
  if (d > 60. || sisa < -60.) return;
  float tebal = (2. + 2.5 * hash(vec2(i, 8.))) * min(1., lajur.y / 9.);
  if (s < 12.) tebal = 5.; // colokan di nama proyek
  float fase = (fract(s / 1300. - t * .13 + hash(vec2(i, 3.))) - .5) * 1300.;
  float pulsa = max(exp(-fase * fase / (fase < 0. ? 9000. : 300.)) * step(0., sisa), exp(-sisa * sisa / (sisa > 0. ? 3000. : 500.))); // data yang lewat, dan ujung yang menyala
  terang += pulsa * exp(-d * .07) * .3;
  if (d > tebal || sisa < 0.) { warna = mix(warna, HANGAT, pulsa * exp(-d * .07)); return; }
  float bulat = sqrt(1. - d * d / tebal / tebal);
  dasar = vec3(.03, .042, .05); kuat = .5 + .35 * max(pulsa, benang);
  terang = .12 + .4 * bulat + pulsa + lentera * bulat;
  warna = mix(mix(DINGIN, JAHE, benang), HANGAT, clamp(pulsa + lentera * 3. * (1. - benang), 0., 1.));
}

void gambarKucing() {
  // Butiran dari seluruh layar merapat ke tempatnya, tidak serentak
  float rapat = clamp(susun * 1.7 - .7 * noise(sel / skala * .011 + 3.), 0., 1.);
  if (hash(sel + 19.) > rapat * 3.) return;
  float sebar = (1. - rapat) * (1. - rapat);
  vec2 c = (vec2(p.x, y) - kucing.xy) / kucing.z;
  // Wajah cukup rapat supaya terbaca; makin ke pinggir makin lepas dan tidak rata, jadi tidak pernah terbentuk sempurna
  float longgar = smoothstep(.45, 1.25, length(c)) * smoothstep(.15, .85, noise(c * 1.9 + 7. + t * .12));
  c += acak * (.05 + 2. * longgar * dot(acak, acak)) + longgar * .2 * (vec2(noise(c * 2.6 + t * .2), noise(c * 2.6 + 40. - t * .2)) - .5)
    + putar(sebar * 2.) * acak * sebar * layar.y * 1.5 / kucing.z;
  if (abs(c.x) > 2.2 || c.y < -1.7) return;
  vec2 l = (lampu + vec2(0, s) - kucing.xy) / kucing.z, leher = vec2(0, .95);
  float napas = sin(t * 1.3), badan = length((vec2(c.x, c.y - 2.45) * vec2(.74, .6)) * (1. - .02 * napas)) - 1.;
  c = putar(-.07 * sin(t * .6) - .06 * clamp(l.x * .4, -1., 1.)) * (c - leher) + leher + vec2(0, .025 * napas); // dari sini c = koordinat kepala
  vec2 a = vec2(abs(c.x), c.y);
  float kepala = length(a * vec2(.9, 1.08)) - 1.;
  float kuping = segitiga(a, vec2(.86, -1.36), vec2(.14, -.8), vec2(1.02, -.2)) - .05;
  float lebur = max(.3 - abs(kepala - kuping), 0.);
  float tepi = min(kepala, kuping) - lebur * lebur / 1.2;
  float bentuk = min(tepi, badan);
  if (bentuk < 0.) {
    float tebal = sqrt(clamp(-bentuk * 1.8, 0., 1.));
    vec3 arah = vec3(l - c, .7);
    float kena = max(dot(normalize(vec3(c * (1.05 - tebal) * .55, tebal + .25)), normalize(arah)), 0.) * 1.1 / (1. + dot(arah, arah) * .7);
    if (tepi > 0.) kena *= smoothstep(0., .5, tepi);
    kena *= 1. - .7 * smoothstep(.02, -.06, segitiga(a, vec2(.8, -1.12), vec2(.38, -.82), vec2(.84, -.5)));
    terang = kena * (.75 + .5 * noise(c * vec2(26., 9.))) + .5 * exp(bentuk * 16.);
    warna = mix(DINGIN, HANGAT, clamp(kena * 3., 0., 1.)); kuat = .8; dasar = vec3(.016, .024, .032);
    terang = mix(terang, .6, 4. * rapat * (1. - rapat)); // selama berkumpul siluetnya dari pasir terang
  }

  // Mata baru terbuka setelah kucingnya utuh, lalu sesekali berkedip
  float kedip = fract(t / 5.3);
  float buka = smoothstep(.75, 1., susun) * (1. - smoothstep(.965, .98, kedip) * smoothstep(1., .985, kedip));
  vec2 e = a - vec2(.43, -.04);
  float mata = abs(e.y + e.x * .28) - .19 * buka * (1. - e.x * e.x / .085);
  float kumis = min(garis(a, vec2(.42, .36), vec2(1.45, .2)), garis(a, vec2(.42, .43), vec2(1.42, .5)));
  if (kumis * kucing.z < 1.6) { terang = .8; kuat = .75; warna = vec3(.85, .9, .92); }
  if (segitiga(a, vec2(0, .36), vec2(-.09, .26), vec2(.09, .26)) < 0.) { terang = 1.; kuat = 1.; warna = JAHE * .6; }
  if (mata < .035 && tepi < 0.) { terang = 0.; dasar = vec3(.012, .016, .02); }
  if (mata < 0.) {
    vec2 lihat = l / (1. + length(l)) * vec2(.13, .05);
    lihat.x *= c.x < 0. ? -1. : 1.;
    float lebar = mix(.045, .1, smoothstep(.4, 2.2, length(l)));
    if (length((e - lihat) / vec2(lebar, .17)) > 1.) { terang = .5 + .4 * smoothstep(0., -.12, mata); kuat = 1.; warna = JAHE; }
  }
}

void gambarBola() {
  float r = jariBola();
  vec2 b = (vec2(p.x, y) - bola()) / r;
  if (length(b) > 1.7) return;
  float longgar = smoothstep(.5, 1.2, length(b)) * smoothstep(.15, .85, noise(b * 1.6 + 11. + t * .12));
  b += acak * (.05 + 2. * longgar * dot(acak, acak));
  vec2 c = putar(.4 * sin(t * .9) - ulur * 25.) * b;
  float d = length(b);
  if (d > 1.) return;
  // Tiap petak lilitan punya arah sendiri
  float arah = floor(noise(c * 1.7 + 3.) * 5.);
  vec2 q = putar(arah * 1.1) * c;
  float lilit = abs(sin((q.y + q.x * q.x * .3) * 17.));
  // Keenam kabel menyebar di puncak bola, lalu hilang di antara lilitan
  float untai = b.x * r / (kucing.z * .055 * (1. + 2.2 * smoothstep(-1., .2, b.y)));
  lilit = mix(lilit, abs(sin(untai * 3.1416)), smoothstep(.2, -.35, b.y) * step(abs(untai), 3.));
  vec2 l = (lampu + vec2(0, s) - bola()) / r;
  float z = sqrt(1. - d * d), kena = max(dot(vec3(b, z), normalize(vec3(l, 1.4))), 0.) / (1. + dot(l, l) * .06);
  dasar = vec3(.02, .024, .028); kuat = .85; warna = mix(JAHE, HANGAT, kena * lilit);
  terang = (.2 + .8 * kena) * smoothstep(.15, .75, lilit) + .25 * exp((d - 1.) * 16.);
}

void main() {
  p = vec2(gl_FragCoord.x / skala, layar.y - gl_FragCoord.y / skala);
  y = p.y + s;
  float dekat = p.x - lampu.x;
  float ombak = air + gelora.y * (p.x / layar.x - .5) + gelora.x * (6. * sin(p.x * .006 + t * .7) + 3. * sin(p.x * .017 - t * 1.1))
    + 9. * exp(-dekat * dekat / 9000.) * sin(dekat * .05 - t * 4.) * exp(-abs(lampu.y + s - air) / 160.);
  float d = (y - ombak) / layar.y;
  // Butir ikut halaman saat digulir. Di permukaan berkelip, makin dalam makin diam supaya teksnya nyaman dibaca
  sel = vec2(floor(gl_FragCoord.x), floor(layar.y * skala - gl_FragCoord.y) + floor(s * skala));
  acak = vec2(hash(sel + 3.), hash(sel + 71.)) - .5;
  float butir = hash(sel + step(hash(sel + 9.), 1. - smoothstep(.5, 1.2, d)) * floor(mod(t, 60.) * 10.) * vec2(37, 17));

  if (d < 0.) {
    float awan = noise(vec2(p.x / layar.x * 2.5 + t * .03, d * 5.)) * .5 + .5 * noise(vec2(p.x / layar.x * 6. - t * .02, d * 11.));
    gl_FragColor = vec4(mix(vec3(.72, .77, .81), vec3(.88, .9, .9), awan) - step(butir, .16) * .07, 1);
    return;
  }

  // Cahaya matahari yang menembus air, habis di kedalaman
  float miring = p.x / layar.y + d * .4;
  float sorot = d > 4. ? 0. : noise(vec2(miring * 3., t * .12)) * noise(vec2(miring * 7. + 9., t * .2));
  terang = exp(-d * 1.5) * (.05 + 1.1 * sorot) + .5 * exp(-d * 120.);
  dasar = mix(vec3(.05, .085, .11), vec3(.016, .024, .032), smoothstep(0., 1.6, d));

  // Lentera mengikuti kursor, makin kuat di tempat gelap
  float jauh = length(p - lampu) / layar.y;
  lentera = exp(-jauh * jauh * 16.) * smoothstep(.2, 2.5, d) * .34;
  warna = mix(DINGIN, HANGAT, lentera / (terang + lentera + .001));
  terang += lentera;

  float atas = s - layar.y * .6, bawah = s + layar.y * 1.6;
  if (batas.x < bawah && batas.y > atas) for (int i = 0; i < 3; i++) hp(float(i));
  if (batas.y < bawah && batas.z > atas) {
    // Kabut di belakang menara supaya siluetnya terbaca
    terang += .1 * smoothstep(batas.y - layar.y * .4, batas.y + layar.y * .5, y) * smoothstep(batas.z, batas.z - layar.y, y);
    rak(.45, 74., 1.); rak(.8, 128., 2.);
    // Latar diredupkan di belakang daftar proyek
    kuat *= 1. - .4 * smoothstep(batas.y - layar.y * .4, batas.y + layar.y * .2, y) * (1. - smoothstep(batas.z, batas.z + layar.y * .3, y));
  }
  if (proyek[0].y < bawah) for (int i = 0; i < 6; i++) kabel(float(i), proyek[i]);

  for (int i = 0; i < 2; i++) {
    // Salju laut: satu butir per petak, hanyut pelan
    float n = float(i), z = 90. + 70. * n;
    vec2 q = vec2(p.x + 14. * sin(t * .3 + y * .004), y - s * .25 * n - t * 9.) / z, petak = floor(q);
    vec2 di = fract(q) - vec2(hash(petak), hash(petak + 7.)) * .8 - .1;
    terang += .8 * smoothstep(2., .8, length(di) * z) * step(.55, hash(petak + 3.));

    // Gelembung: naik dari bawah garis air, ramai saat air bergelora
    float ramai = clamp((gelora.x - 1.3) * .3, 0., .7) * exp(-d * .7);
    if (ramai < .01) continue;
    z = 64. + 60. * n;
    q = vec2(p.x + 7. * sin(y * .02 + n * 3.), y - s * .3 * n + t * (120. + 70. * n)) / z; petak = floor(q);
    float jari = z * (.04 + .13 * hash(petak + 5.));
    di = (fract(q) - .5) * z - (vec2(hash(petak + 1.), hash(petak + 2.)) - .5) * (z - 2.4 * jari);
    float buih = smoothstep(1.3, .2, abs(length(di) - jari)) + smoothstep(2.4, 1., length(di + jari * .4));
    if (hash(petak + 11.) < ramai) { terang += buih; if (buih > .3) kuat = .8; }
  }

  if (kucing.y - kucing.z * 2. < bawah) { if (susun > 0.) gambarKucing(); gambarBola(); }

  vec3 hasil = mix(dasar, warna, step(butir, terang) * kuat);

  // Nama luruh jadi pasir yang hanyut ke atas
  if (lepas > 0. && lepas < 1.) {
    float luruh = clamp(lepas * 1.8 - .8 * noise(p * .009 + 3.), 0., 1.); // tidak serentak, terkikis sebagian-sebagian
    vec2 sebar = (vec2(hash(p + 3.), hash(p + 71.)) - .5) * luruh * .2 + luruh * luruh * (vec2(-.1, .22) + .3 * (vec2(noise(p * .006 + t * .1), noise(p * .006 + 40.)) - .5));
    float huruf = texture2D(nama, (p + sebar * layar.y) / layar).a;
    if (hash(p + 19.) < huruf * (1. - luruh)) hasil = vec3(.95, .93, .9);
  }
  gl_FragColor = vec4(hasil, 1);
}`;
