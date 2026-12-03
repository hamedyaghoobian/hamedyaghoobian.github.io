---
layout: page
title: Commons
permalink: /commons/
wide: true
dek: "Engines, models and data, made along the way and given back for anyone to use, cite and build on."
---
{%- comment -%}
  Commons (08): what the readings are made with, kept apart from the pieces
  so it can be used on its own. A numbered index that opens in place, the
  same rows as 05 Companions (styles in _sass/faceplate/pages/_tools.scss):
  title, kind, and a live dot while it is still being made. Open, a row
  gives what it does, its spec (status, code, licence, data, used by) and
  the links out. j / k step the rows, enter opens one.
{%- endcomment -%}
<div class="tl">

<div class="fp-toolbar tl-bar">
  <p class="fp-label">2 entries · an engine and a model</p>
  <p class="fp-label tl-bar__hint"><span class="fp-k">j</span><span class="fp-k">k</span>step · <span class="fp-k">enter</span>open · or click a row</p>
</div>

<div class="fp-index tl-index">

<details class="fp-row tl-row" data-fp-part data-kind="engine" id="dastkhat" open>
  <summary class="fp-row__head">
    <span class="fp-row__n">08.1</span>
    <span class="fp-row__t"><span class="cm-crab cm-crab--mark cm-dastkhat" aria-hidden="true"></span>Dastkhat <bdi lang="fa">دست‌خط</bdi></span>
    <span class="fp-row__m"><span class="tl-kind">engine</span></span>
    <span class="fp-row__x" aria-hidden="true">+</span>
  </summary>
  <div class="fp-row__body">
    <p class="fp-label tl-sub">Persian, written out by hand, stroke by stroke</p>
    <figure class="cm-logo"><span class="cm-crab cm-dastkhat" role="img" aria-label="Dastkhat's mark: a reed pen and a curl of ink, painted in blue"></span><figcaption class="fp-label">the reed, after the painted pots of Sialk and Susa</figcaption></figure>
    <p class="tl-desc">An engine that writes typed Persian out again as a pen would, right to left, at the speed a hand moves. Each word is shaped in nasta'liq or naskh, each letter thinned to the single line a pen would take, and the pen's ink pools where it slows. Two hands, each measured against real letters: a Qajar reed and a fine modern pen. It writes whole letters, and it writes back: type a reply and each word is written once it is finished, and a word taken back is crossed out, never erased.</p>
    <p class="fp-label tl-list-h">what's inside</p>
    <ul class="tl-list">
      <li>Shaping with HarfBuzz: joining forms, lām-alef, where the dots and marks sit</li>
      <li>Single-line skeletons for every letter of Noto Nastaliq Urdu and Vazirmatn, repaired by hand where the tracing goes wrong</li>
      <li>Two hands, a reed and a fine pen, and a seed that makes no two pages alike</li>
      <li>An ink model after Rafael Cespedes's <em>If This Finds You</em></li>
    </ul>
    <dl class="fp-spec tl-spec">
      <dt>status</dt><dd>In use, still being refined</dd>
      <dt>used by</dt><dd><a href="{{ '/readings-otherwise/what-the-hand-gives-back/' | relative_url }}">06.6 What the Hand Gives Back</a></dd>
      <dt>stack</dt><dd>TypeScript · HarfBuzz (WASM) · Canvas</dd>
      <dt>credits</dt><dd>Noto Nastaliq Urdu and Vazirmatn (SIL Open Font License) · ink after <a href="https://github.com/rafaelcespedes/if-this-finds-you">If This Finds You</a> (MIT)</dd>
      <dt>licence</dt><dd>Code: <a href="https://github.com/hamedyaghoobian/dastkhat/blob/main/LICENSE">MIT</a>. The piece, 06.6: <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Fonts and ink keep their own terms.</dd>
      <dt>code</dt><dd><a href="https://github.com/hamedyaghoobian/dastkhat">github.com/hamedyaghoobian/dastkhat</a></dd>
    </dl>
    <a class="tl-open" href="https://github.com/hamedyaghoobian/dastkhat" target="_blank" rel="noopener">Code <span aria-hidden="true">↗</span></a>
  </div>
</details>

<details class="fp-row tl-row" data-fp-part data-kind="model" id="kharchanggpt">
  <summary class="fp-row__head">
    <span class="fp-row__n">08.2</span>
    <span class="fp-row__t"><span class="cm-crab cm-crab--mark" aria-hidden="true"></span>KharchangGPT <bdi lang="fa">خرچنگ</bdi></span>
    <span class="fp-row__m"><span class="tl-status"><span class="fp-live" title="still being trained"></span>training</span><span class="tl-kind">model</span></span>
    <span class="fp-row__x" aria-hidden="true">+</span>
  </summary>
  <div class="fp-row__body">
    <p class="fp-label tl-sub">A Persian PenGPT, named for the scrawl it is trying to grow out of</p>
    <figure class="cm-logo"><span class="cm-crab" role="img" aria-label="KharchangGPT's mark: a crab, painted in blue"></span><figcaption class="fp-label">the crab, after the painted pots of Sialk and Susa</figcaption></figure>
    <p class="tl-desc">Dastkhat writes from a font; KharchangGPT learned from people. Its name comes from <em>khat-e kharchang-ghoorbaghe</em>, <bdi lang="fa" style="white-space: nowrap">خط خرچنگ‌قورباغه</bdi>, crab-frog writing: what every Persian teacher has called a pupil's illegible scrawl, and what a model's first pages look like. It is a small transformer after Sam Greydanus's <a href="https://greydanus.github.io/2026/11/12/pengpt/">PenGPT</a>, trained on the pen-tip paths of a few hundred Persian writers on tablets and screens. Given a word and a writer, it writes the word as that writer might have: their stroke order, where their dots fall, how their letters join. It writes words, numbers and sums, and short sentences word by word.</p>
    <p class="fp-label tl-list-h">so far</p>
    <ul class="tl-list">
      <li>About 49,000 handwritten Persian words from 236 writers, including words cut from whole handwritten paragraphs and checked by the model itself</li>
      <li>Numbers and sums, with more ×, ÷, + and = made from the writers' own strokes</li>
      <li>Tested on writers it has never seen</li>
    </ul>
    <dl class="fp-spec tl-spec">
      <dt>status</dt><dd>Training. The code is open; the trained weights are not released yet, while the licence of the training data is settled.</dd>
      <dt>model</dt><dd>8.8 million parameters, small enough to run in a browser</dd>
      <dt>after</dt><dd>Sam Greydanus, <a href="https://greydanus.github.io/2026/11/12/pengpt/">PenGPT</a>, of which it is a fork</dd>
      <dt>licence</dt><dd><a href="https://github.com/hamedyaghoobian/kharchanggpt/blob/main/LICENSE">Apache 2.0</a>, as PenGPT. The training data keeps its own terms.</dd>
      <dt>code</dt><dd><a href="https://github.com/hamedyaghoobian/kharchanggpt">github.com/hamedyaghoobian/kharchanggpt</a></dd>
    </dl>
    <a class="tl-open" href="https://github.com/hamedyaghoobian/kharchanggpt" target="_blank" rel="noopener">Code <span aria-hidden="true">↗</span></a>
  </div>
</details>

</div>

<section class="tl-about" aria-labelledby="tl-about-t">
  <h2 class="fp-label" id="tl-about-t">about the commons</h2>
  <p>Some of what gets built for a project is useful beyond it. Those parts are released here on their own, each with its code, its licence and how far along it is.</p>
</section>

</div>
