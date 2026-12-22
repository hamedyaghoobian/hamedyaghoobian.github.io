---
layout: page
title: "KharchangGPT: a small pen transformer that writes Persian"
heading: "KharchangGPT"
n: "08.2"
dek: "A Persian PenGPT, named for the scrawl it is trying to grow out of"
permalink: /commons/kharchanggpt/
keep_case: true
---
{%- comment -%}
  The write-up for Commons entry 08.2, after Sam Greydanus's PenGPT post.
  Every figure is the model's own ink, drawn as inline SVG in the page's
  ink colour (_includes/kharchanggpt/, made by ptrain/site_figs.py in the
  KharchangGPT repo from run 8). No real POH-Db ink is shown.
  Styles: _sass/faceplate/pages/_kharchanggpt.scss.
{%- endcomment -%}

<div class="pj-head">
<dl class="fp-spec pj-spec" data-t="spec">
  <dt>status</dt><dd><span class="pj-live"><span class="fp-live" title="still being made"></span>trained · runs in your browser</span></dd>
  <dt>model</dt><dd>5.9 million parameters · a decoder-only transformer · starts from PenGPT's English weights</dd>
  <dt>data</dt><dd>POH-Db: 49,080 handwritten Persian words by 236 writers, with numbers and the signs of sums</dd>
  <dt>after</dt><dd>Sam Greydanus, <a href="https://greydanus.github.io/2026/11/12/pengpt/">PenGPT</a>, of which it is a fork</dd>
  <dt>paper</dt><dd>in preparation</dd>
  <dt>licence</dt><dd>Code: <a href="https://github.com/hamedyaghoobian/kharchanggpt/blob/main/LICENSE">Apache 2.0</a>, as PenGPT. Weights: <a href="{{ '/assets/kharchanggpt/LICENSE.txt' | relative_url }}">AGPL-3.0</a>, as POH-Db asks.</dd>
  <dt>trained on</dt><dd><a href="https://github.com/SLTLabAUT/POH-Db">POH-Db</a> (SLTLabAUT, Dec. 2023)</dd>
  <dt>code</dt><dd><a href="https://github.com/hamedyaghoobian/kharchanggpt">github.com/hamedyaghoobian/kharchanggpt</a></dd>
</dl>
</div>

<figure class="kg-fig kg-fig--hero">
{% include kharchanggpt/hero.svg %}
<figcaption data-t="c-hero"><bdi lang="fa">خط خرچنگ قورباغه</bdi>, "crab-frog writing", written twelve times by KharchangGPT, each in the hand of a writer it never saw in training. Each hand is set by three of that writer's own words, which are not shown.</figcaption>
</figure>

Every Persian schoolchild has been told their writing is <bdi lang="fa">خط خرچنگ قورباغه</bdi>, *khat-e kharchang-ghoorbaghe*: crab-frog writing, a scrawl no one can read. KharchangGPT is named for it, because that is what its first pages looked like, and because it is still growing out of it.
{: data-t="p-name"}

It is a small transformer that writes Persian by hand, one pen movement at a time. Given a word and a writer, it writes the word as that writer might: their stroke order, where their dots fall, how their letters join and where a word breaks into pieces. Shown three words by someone it has never seen, it picks up their hand. It is a fork of Sam Greydanus's [PenGPT](https://greydanus.github.io/2026/11/12/pengpt/), which learned to write English in many hands, and the question it asks is how far the same small recipe goes on a script that is cursive, runs right to left, and is written with a tenth of the ink.
{: data-t="p-what"}

## Try it
{: data-t="h-try"}

Type something in Persian and KharchangGPT writes it, one word after another, in the hand you choose. The model, 5 MB, runs in your browser: nothing you type leaves your device. *Another hand* picks one of its 207 writers at random; towards *loose* the ink wanders more. The model heeds a writer's name far less than the words before, so each hand first writes three words of its own, which are not shown, and takes its style from them.
{: data-t="p-try"}

{% include kharchanggpt/demo.html %}

## How it works
{: data-t="h-how"}

The model is PenGPT's, unchanged. A word's pen path is set on a common frame, snapped to a fine grid and written as steps between neighbouring cells, with marks for putting the pen down and lifting it; common runs of steps are merged into single tokens, as text is for a language model. A decoder-only transformer writes these tokens one after another, looking at the text it has been asked to write and at a learned vector for the writer. Persian words begin at their right edge, so each word is placed with its right edge at the origin; nothing else in the model changes for Persian.
{: data-t="p-how1"}

Persian asks for things English does not. Most letters join their neighbours and change shape with them; a word breaks into separate pieces wherever a non-joining letter stands; and many letters differ only in their dots, which a writer usually adds after the body of a piece, and sometimes after the whole word. The model is told none of this. It learns the order from the ink.
{: data-t="p-how2"}

## The data
{: data-t="h-data"}

The ink comes from POH-Db, an online Persian handwriting database collected through a public website: pen-tip paths from writers on tablets and touch screens, with what they were asked to write. After leaving out the words drawn with a mouse or a touchpad and cutting the rest into single words, there are 49,080 words by 236 writers, about a tenth of what PenGPT learned English from.
{: data-t="p-data1"}

Two kinds of page give words. Word-list pads hold one to three words a line, and are cut at the widest gaps between pieces of ink. Paragraph pages hold whole handwritten passages, which are harder: a cut that slips by a word still looks like handwriting. So every word cut from a page is checked by a trained model, and kept only if its own text fits its ink better than the words before and after it do. That adds a quarter more words and 54 writers. Numbers come from the pads, and the signs of sums, which the writers hardly wrote, are made from their own strokes.
{: data-t="p-data2"}

<figure class="kg-fig kg-fig--tiny">
{% include kharchanggpt/sums.svg %}
<figcaption data-t="c-sums">A year, a product and a sum. Sums are written left to right, as POH-Db's writers wrote them.</figcaption>
</figure>

## What helps
{: data-t="h-helps"}

Two measures judge each model. The *word score* is how likely the model finds the real ink of writers it has never seen, in nats per pen movement, lower being better; it is measured on each word alone and after one and three other words by the same writer. *Legibility* is how often a Persian handwriting reader, trained for this, reads the model's ink exactly, on words that neither the reader nor the model ever saw. The reader reads real ink of those words exactly 44% of the time, which is the mark to reach.
{: data-t="p-measure"}

| | Word score after 3 words | Read exactly |
|---|---|---|
| Real ink | | 44.0% |
| From scratch | 0.843 | 21.8% |
| **From PenGPT's English weights** | **0.822** | **30.7%** |
| … without the words from paragraph pages | 0.840 | 30.7% |
| … with three times as many page words | 0.809 | 26.3% |
| … trained on whole lines | 0.834 | 21.2% |
| … with Urdu handwriting first | 0.829 | 25.3% |
{: .kg-table data-t="table"}

**English helps most.** A model that has only ever written English, in another script and the other direction, is a better start for Persian than none. Against the same model trained from scratch, it lifts exact reading from 21.8% to 30.7%, and unlike the model from scratch it is not thrown off by a few words of a new writer. What carries over is not letter shapes but pen movement, and the habit of reading a hand off earlier words.
{: data-t="p-english"}

**Page words help, up to a point.** Taking the paragraph words away makes new writers harder to predict. Cutting three times as many of them with a second cutter, in which the model itself chooses the cuts, makes new writers easiest to predict of any model, but its own writing is read less often, on both of two seeds. More hands help it imitate a hand and cost it clarity.
{: data-t="p-pages"}

**Some things did not help.** Training on whole lines in the order written, or on Urdu handwriting between English and Persian, both made new writers harder to predict. Urdu shares most of Persian's letters but writes some of them differently by hand, and was never mixed into the Persian data. The numbers for runs with one seed are close to the spread between seeds, so the finer orderings are suggestive.
{: data-t="p-not"}

## Samples
{: data-t="h-samples"}

<div class="kg-pair">
<figure class="kg-fig">
{% include kharchanggpt/hands_likely.svg %}
<figcaption data-t="c-likely">Most likely: temperature 0.3.</figcaption>
</figure>
<figure class="kg-fig">
{% include kharchanggpt/hands_sampled.svg %}
<figcaption data-t="c-sampled">Sampled: temperature 0.9.</figcaption>
</figure>
</div>

Two sentences, <bdi lang="fa">امروز هوا خیلی خوب است</bdi> ("the weather is very nice today") and <bdi lang="fa">کتاب را روی میز گذاشتم</bdi> ("I put the book on the table"), in the hands of four writers it trained on, one writer to each pair of lines. The most likely ink is clean and close to the writer; sampled ink wanders more, and is read less often.
{: data-t="p-samples"}

## Picking up a new hand
{: data-t="h-new"}

PenGPT trains on up to four words by one writer at a time, so at writing time a few real words are enough to set a hand. KharchangGPT does the same.
{: data-t="p-new"}

<figure class="kg-fig kg-fig--small">
{% include kharchanggpt/alone.svg %}
<figcaption data-t="c-alone"><bdi lang="fa">فردا به خانه برمی‌گردم</bdi>, "tomorrow I'm going home", with no writer (top), then after three words by each of three writers it never saw. The third turns <bdi lang="fa">خانه</bdi>, home, into <bdi lang="fa">خاله</bdi>, aunt, and loses the last word's ending.</figcaption>
</figure>

## Taught by a reader
{: data-t="h-taught"}

The model in the demo went one step further, after [Inkling's post-training for handwritten maths](https://pythonomar22.github.io/blog/post-training-inkling-2-mini-to-write-math-by-hand.html). It wrote each of a few thousand words several times; a second reader, trained apart from the one that scores the model and on words of its own, picked a writing it could read and one it could not; and over three rounds the model was taught to prefer the first, while still training on real ink. On the held-out words, which neither the training nor the second reader used, the scoring reader now reads its most likely writing exactly 37 times in a hundred, against 32 before, and as the demo writes, 38 against 29. The price is small: it finds new writers' real ink a little less likely (0.842 against 0.828 after three of their words), as it now writes more plainly than most people do. The figures above are from the model before this step.
{: data-t="p-taught"}

## What it can't do
{: data-t="h-cant"}

It writes single words well and sentences only word by word; it has no sense of a line or a page. The reader reads a little under four in ten of its words exactly, against a little over four in ten for real ink. It writes the everyday hand of POH-Db's writers, close to naskh, not the calligrapher's nasta'liq, for which [Dastkhat]({{ '/commons/' | relative_url }}#dastkhat) is the engine. And its signs for sums are cleaner and more alike than anyone's real ones.
{: data-t="p-cant"}

## Where it stands
{: data-t="h-stands"}

The code is open, under Apache 2.0 like PenGPT, with every step of the data preparation. The trained model is the 5 MB file the demo above runs, [kharchanggpt.npz]({{ '/assets/kharchanggpt/kharchanggpt.npz' | relative_url }}), in the packed form PenGPT's own pen reads; its writers appear only as random ids. The weights are released under the [AGPL-3.0]({{ '/assets/kharchanggpt/LICENSE.txt' | relative_url }}), at the request of POH-Db's authors. It was trained on POH-Db, made by the Speech and Language Technology Lab at Amirkabir University of Technology with DeepMine, from the handwriting of the people who wrote on [FarsiHandwriting.ir](https://farsihandwriting.ir/); my thanks to all of them, and to POH-Db's authors for agreeing to the release.
{: data-t="p-stands"}

{% comment %} p (or the button in the crumb) reads the page in Persian: the Readings pages' switch, and this page's Persian {% endcomment %}
<link rel="stylesheet" href="{{ '/readings-otherwise/lang.css' | relative_url }}">
<script src="{{ '/readings-otherwise/lang.js' | relative_url }}"></script>
<script src="{{ '/assets/kharchanggpt/fa.js' | relative_url }}"></script>
