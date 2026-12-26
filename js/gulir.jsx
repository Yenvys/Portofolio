// Animasi scroll lewat @bsmnt/scrollytelling. Setelah mengubah file ini: npm run build
import { createRoot } from 'react-dom/client';
import * as Scrollytelling from '@bsmnt/scrollytelling';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

// `kabel` ada di main.js dan dibaca shader tiap frame
const ulur = { target: kabel, start: 0, end: 98, fromTo: [{ ulur: 0 }, { ulur: 1, ease: 'none' }] };

createRoot(document.createElement('div')).render(
  <Scrollytelling.Root trigger="#proyek ul" start="top 70%" end="max">
    <Scrollytelling.Animation tween={ulur} />
  </Scrollytelling.Root>
);

// Digulir ke bawah teks keluar, digulir ke atas teks hilang lagi: judul dan nama proyek per huruf, sisanya per kata.
// Dipecah per kata, bukan per baris, supaya tetap benar saat bahasa atau lebar layar berganti.
gsap.registerPlugin(ScrollTrigger, SplitText);
let teks;
function setelTeks() {
  teks?.revert();
  teks = akar.dataset.gerak !== 'nyala' ? null : gsap.context(() => {
    for (const el of document.querySelectorAll('main :is(h2, h3 a, p, dl > div)')) {
      const judul = el.matches('h2, h3 a');
      // Label untuk pembaca layar: nama proyek dari SplitText, h2 dari tulis() di main.js karena isinya dua bahasa
      const { chars, words } = new SplitText(el, judul
        ? { type: 'words, chars', tag: 'span', charsClass: 'kata', aria: el.matches('h2') ? 'none' : 'auto' }
        : { type: 'words', tag: 'span', wordsClass: 'kata', aria: 'none' });
      // Urutan dihitung per bahasa, supaya bahasa kedua tidak menunggu yang pertama
      const giliran = (_, k) => {
        const teman = [...(k.closest('main [lang], small') ?? el).querySelectorAll('.kata')];
        return teman.indexOf(k) * (judul ? Math.min(.04, .5 / teman.length) : .016); // judul panjang tidak lebih lama dari yang pendek
      };
      gsap.from(judul ? chars : words, {
        opacity: 0, y: judul ? '.45em' : 14, duration: judul ? .8 : .5, ease: judul ? 'expo.out' : 'power2.out',
        stagger: giliran,
        scrollTrigger: {
          trigger: el.closest('h3') ? el.closest('li') : el, start: 'clamp(top 82%)', // garis yang sama dipakai kabel di laut.js
          toggleActions: 'none none none none',
          onEnter: st => st.animation.timeScale(1).play(),
          onLeaveBack: st => st.animation.timeScale(2).reverse(),
        },
      });
    }
  });
}
document.fonts.ready.then(setelTeks);
new MutationObserver(setelTeks).observe(akar, { attributeFilter: ['data-gerak'] });

// Ganti bahasa mengubah tinggi halaman, jadi awal dan akhir scroll-nya dihitung ulang
new ResizeObserver(() => ScrollTrigger.refresh()).observe(document.body);
