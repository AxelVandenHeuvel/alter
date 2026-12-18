// Render the store artwork from the landing page's assets and recorded product demos.
/* global document */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const output = 'store/artwork';
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(new URL('../docs/index.html', import.meta.url).href);
  const capture = (name) => page.screenshot({ path: `${output}/${name}.png` });
  await page.addStyleTag({ content: `
    header.wrap, footer, .split, .copy > *:not(.brand) {display:none}
    .hero.wrap {width:100%; max-width:none; height:92vh; padding:0; display:flex; align-items:center}
    .copy {margin-left:6vw; width:auto}
    .brand {font-size:min(26vw,50vh);letter-spacing:-.08em}
    .brand img {width: .78em;height:.78em;margin-right:.12em}
    .art {position:absolute;right:6vw;width:80vh;bottom:6vh;margin:0}
    .art svg {stroke-width:2}
    .tape {background-color:var(--red);color:var(--paper);height:8vh}
    @media(max-width:600px){
      .copy{margin-left:6vw;transform:translateY(-16px)}
      .brand {font-size:24vw}
      .brand img {display:none}
      .art {width:77vh}
    }
  ` });
  await page.evaluate(() => document.querySelector('.copy').prepend(document.querySelector('.brand')));
  for (const [name, width, height] of [['small', 440, 280], ['marquee', 1400, 560]]) {
    await page.setViewportSize({width, height});
    await capture(name);
  }
  await page.setViewportSize({ width:1280, height:800 });
  await page.addStyleTag({content: `
    body::after {display:none}
    video {width:100%;height:100%;border:0;box-shadow:none}
  `});
  for (const [file, time] of [['hacker-news-dark',10], ['hide-sidebar',14], ['download-article',11]]) {
    await page.evaluate(async ({file,time}) => {
      const video = document.createElement('video');
      video.muted = true;
      video.src = 'demo/' + file + '.mp4';
      document.body.replaceChildren(video);
      await new Promise((resolve,reject) => {
        video.onseeked = resolve;
        video.onerror = () => reject(new Error('Cannot decode ' + file));
        video.currentTime = time;
      });
    }, {file,time});
    await capture(file);
  }
} finally {
  await browser.close();
}
