import pptxgen from 'pptxgenjs';
import inputScreenshot from '@assets/detonex-input-screen.png';
import resultsScreenshot from '@assets/detonex-results-screen.png';
import burnProfileChart from '@assets/detonex-burn-profile-chart.png';
import burnRateChart from '@assets/detonex-burn-rate-chart.png';
import {
  BRAND,
  HERO,
  INTRO_PARAGRAPH,
  FEATURES,
  SOVEREIGN_SECTION,
  INTERFACE_SECTION,
  RESULTS_SECTION,
  CHARTS_SECTION,
  ACCURACY_CALLOUT,
  SPECS,
  ADVANTAGES,
  COMPOSITION_OPTIMIZER_CALLOUT,
  CONTACT,
} from '@/data/pamphlet-content';
import { loadImageAsset, fitWithin, triggerDownload } from '@/lib/export-assets';

// A4 portrait, matching the on-screen/print page proportions (794x1123px).
const PAGE_W_IN = 8.27;
const PAGE_H_IN = 11.69;
const MARGIN_X = 0.45;
const CONTENT_W = PAGE_W_IN - MARGIN_X * 2;

const C = BRAND.colors;

export async function generatePamphletPptx(): Promise<void> {
  const pptx = new pptxgen();
  pptx.defineLayout({ name: 'A4_PORTRAIT', width: PAGE_W_IN, height: PAGE_H_IN });
  pptx.layout = 'A4_PORTRAIT';
  pptx.author = BRAND.companyName;
  pptx.title = `${BRAND.productName} Product Pamphlet`;

  const [input, results, burnProfile, burnRate] = await Promise.all([
    loadImageAsset(inputScreenshot),
    loadImageAsset(resultsScreenshot),
    loadImageAsset(burnProfileChart),
    loadImageAsset(burnRateChart),
  ]);

  buildSlideOne(pptx, input);
  buildSlideTwo(pptx, results, burnProfile, burnRate);

  const blob = (await pptx.write({ outputType: 'blob' })) as Blob;
  triggerDownload(blob, 'DETONEX-Pamphlet.pptx');
}

function buildSlideOne(pptx: pptxgen, input: Awaited<ReturnType<typeof loadImageAsset>>) {
  const slide = pptx.addSlide();
  slide.background = { color: 'FFFFFF' };
  let y = 0.35;

  slide.addText(BRAND.companyName, {
    x: MARGIN_X,
    y,
    w: 4,
    h: 0.3,
    fontSize: 12,
    bold: true,
    color: C.primary,
    charSpacing: 2,
  });
  slide.addText(BRAND.brandLine.toUpperCase(), {
    x: PAGE_W_IN - MARGIN_X - 4,
    y,
    w: 4,
    h: 0.3,
    align: 'right',
    fontSize: 8,
    bold: true,
    color: C.muted,
  });
  y += 0.4;
  slide.addShape('rect', { x: 0, y, w: PAGE_W_IN, h: 0.05, fill: { color: C.accent } });
  y += 0.15;

  // Hero band
  const heroH = 2.55;
  slide.addShape('rect', { x: 0, y, w: PAGE_W_IN, h: heroH, fill: { color: C.primary } });
  let hy = y + 0.25;
  slide.addText(BRAND.productName, {
    x: MARGIN_X,
    y: hy,
    w: CONTENT_W,
    h: 0.55,
    fontSize: 34,
    bold: true,
    color: C.white,
  });
  hy += 0.55;
  slide.addText(BRAND.productTagline, {
    x: MARGIN_X,
    y: hy,
    w: CONTENT_W,
    h: 0.3,
    fontSize: 11,
    bold: true,
    color: C.accent,
  });
  hy += 0.35;
  slide.addText(HERO.description, {
    x: MARGIN_X,
    y: hy,
    w: CONTENT_W,
    h: 0.6,
    fontSize: 11,
    color: C.white,
    valign: 'top',
  });
  hy += 0.62;
  const statW = CONTENT_W / 3;
  HERO.stats.forEach((s, i) => {
    slide.addText(
      [
        { text: `${s.value}\n`, options: { fontSize: 20, bold: true, color: C.accent, breakLine: true } },
        { text: s.label.toUpperCase(), options: { fontSize: 8, bold: true, color: 'D9E1EC' } },
      ],
      { x: MARGIN_X + i * statW, y: hy, w: statW, h: 0.55 },
    );
  });
  hy += 0.62;
  slide.addText(HERO.platforms.join('   \u2022   '), {
    x: MARGIN_X,
    y: hy,
    w: CONTENT_W,
    h: 0.3,
    fontSize: 9,
    bold: true,
    color: C.white,
  });

  y += heroH + 0.12;
  slide.addShape('rect', { x: 0, y, w: PAGE_W_IN, h: 0.05, fill: { color: C.accent } });
  y += 0.18;

  slide.addText(INTRO_PARAGRAPH, {
    x: MARGIN_X,
    y,
    w: CONTENT_W,
    h: 0.75,
    fontSize: 10,
    color: C.primary,
  });
  y += 0.8;

  y = addSectionLabel(slide, 'Capability Overview', y);
  const colW = (CONTENT_W - 0.15) / 2;
  const rowH = 0.62;
  FEATURES.forEach((f, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const fx = MARGIN_X + col * (colW + 0.15);
    const fy = y + row * rowH;
    slide.addShape('rect', { x: fx, y: fy, w: colW, h: rowH - 0.06, line: { color: 'D8DEE8', width: 0.75 } });
    slide.addText(
      [
        { text: `${f.title}\n`, options: { fontSize: 10, bold: true, color: C.primary, breakLine: true } },
        { text: f.description, options: { fontSize: 8, color: '5B7089' } },
      ],
      { x: fx + 0.1, y: fy + 0.04, w: colW - 0.2, h: rowH - 0.14, valign: 'top' },
    );
  });
  y += rowH * Math.ceil(FEATURES.length / 2) + 0.1;

  y = addSectionLabel(slide, SOVEREIGN_SECTION.title, y);
  const sovTextW = CONTENT_W - 1.9;
  slide.addText(
    [
      { text: `${SOVEREIGN_SECTION.body} `, options: { fontSize: 8, color: C.primary } },
      { text: SOVEREIGN_SECTION.boldNote, options: { fontSize: 8, bold: true, color: C.primary } },
    ],
    { x: MARGIN_X, y, w: sovTextW, h: 0.85, valign: 'top' },
  );
  slide.addShape('rect', {
    x: MARGIN_X + sovTextW + 0.15,
    y,
    w: CONTENT_W - sovTextW - 0.15,
    h: 0.85,
    fill: { color: 'F7EFDD' },
    line: { color: C.accent, width: 1.5 },
  });
  slide.addText(
    [
      {
        text: `${SOVEREIGN_SECTION.callout.title.toUpperCase()}\n`,
        options: { fontSize: 8, bold: true, color: C.primary, breakLine: true },
      },
      { text: SOVEREIGN_SECTION.callout.body, options: { fontSize: 7.5, color: C.primary } },
    ],
    { x: MARGIN_X + sovTextW + 0.25, y: y + 0.05, w: CONTENT_W - sovTextW - 0.35, h: 0.75, valign: 'top' },
  );
  y += 0.95;

  y = addSectionLabel(slide, INTERFACE_SECTION.title, y);
  const imgBoxH = 2.15;
  const fitted = fitWithin(input, CONTENT_W, imgBoxH);
  const imgX = MARGIN_X + (CONTENT_W - fitted.w) / 2;
  slide.addShape('rect', {
    x: imgX - 0.02,
    y: y - 0.02,
    w: fitted.w + 0.04,
    h: fitted.h + 0.04,
    line: { color: C.primary, width: 1.5 },
    fill: { color: 'F2F4F7' },
  });
  slide.addImage({ data: input.dataUri, x: imgX, y, w: fitted.w, h: fitted.h });
  y += fitted.h + 0.12;
  slide.addText(INTERFACE_SECTION.caption, {
    x: MARGIN_X,
    y,
    w: CONTENT_W,
    h: 0.25,
    align: 'center',
    italic: true,
    fontSize: 8,
    color: C.muted,
  });

  addFooter(slide, 1);
}

function buildSlideTwo(
  pptx: pptxgen,
  results: Awaited<ReturnType<typeof loadImageAsset>>,
  burnProfile: Awaited<ReturnType<typeof loadImageAsset>>,
  burnRate: Awaited<ReturnType<typeof loadImageAsset>>,
) {
  const slide = pptx.addSlide();
  slide.background = { color: 'FFFFFF' };
  let y = 0.35;

  slide.addText(
    [
      { text: `${BRAND.productName}  `, options: { fontSize: 12, bold: true, color: C.primary } },
      { text: '\u2014 Technical Overview', options: { fontSize: 10, color: C.muted } },
    ],
    { x: MARGIN_X, y, w: 5, h: 0.3 },
  );
  slide.addText(BRAND.companyName, {
    x: PAGE_W_IN - MARGIN_X - 4,
    y,
    w: 4,
    h: 0.3,
    align: 'right',
    fontSize: 8,
    bold: true,
    color: C.muted,
  });
  y += 0.35;
  slide.addShape('rect', { x: 0, y, w: PAGE_W_IN, h: 0.05, fill: { color: C.accent } });
  y += 0.2;

  y = addSectionLabel(slide, RESULTS_SECTION.title, y);
  const resultsBoxH = 2.9;
  const fittedResults = fitWithin(results, CONTENT_W, resultsBoxH);
  const rImgX = MARGIN_X + (CONTENT_W - fittedResults.w) / 2;
  slide.addShape('rect', {
    x: rImgX - 0.02,
    y: y - 0.02,
    w: fittedResults.w + 0.04,
    h: fittedResults.h + 0.04,
    line: { color: C.primary, width: 1.5 },
    fill: { color: 'F2F4F7' },
  });
  slide.addImage({ data: results.dataUri, x: rImgX, y, w: fittedResults.w, h: fittedResults.h });
  y += fittedResults.h + 0.2;

  y = addSectionLabel(slide, CHARTS_SECTION.title, y);
  const chartColW = (CONTENT_W - 0.2) / 2;
  const chartH = 1.7;
  [
    { img: burnProfile, caption: CHARTS_SECTION.charts[0].caption, x: MARGIN_X },
    { img: burnRate, caption: CHARTS_SECTION.charts[1].caption, x: MARGIN_X + chartColW + 0.2 },
  ].forEach(({ img, caption, x }) => {
    const fitted = fitWithin(img, chartColW, chartH);
    const cx = x + (chartColW - fitted.w) / 2;
    slide.addShape('rect', {
      x: cx - 0.02,
      y: y - 0.02,
      w: fitted.w + 0.04,
      h: fitted.h + 0.04,
      line: { color: C.primary, width: 1.5 },
      fill: { color: 'F2F4F7' },
    });
    slide.addImage({ data: img.dataUri, x: cx, y, w: fitted.w, h: fitted.h });
    slide.addText(caption, {
      x,
      y: y + fitted.h + 0.05,
      w: chartColW,
      h: 0.25,
      align: 'center',
      italic: true,
      fontSize: 8,
      color: C.muted,
    });
  });
  y += chartH + 0.35;

  const calloutW = (CONTENT_W - 0.2) / 2;
  slide.addShape('rect', {
    x: MARGIN_X,
    y,
    w: calloutW,
    h: 1.0,
    fill: { color: 'F7EFDD' },
    line: { color: C.accent, width: 1.5 },
  });
  slide.addText(
    [
      {
        text: `${ACCURACY_CALLOUT.label.toUpperCase()}\n`,
        options: { fontSize: 8.5, bold: true, color: C.primary, breakLine: true },
      },
      { text: ACCURACY_CALLOUT.body, options: { fontSize: 9.5, color: C.primary } },
    ],
    { x: MARGIN_X + 0.12, y: y + 0.08, w: calloutW - 0.24, h: 0.85, valign: 'top' },
  );

  slide.addTable(
    SPECS.map(([label, value]) => [
      { text: label, options: { bold: true, color: C.primary, fontSize: 7.5 } },
      { text: value, options: { color: '5B7089', fontSize: 7.5 } },
    ]),
    {
      x: MARGIN_X + calloutW + 0.2,
      y,
      w: calloutW,
      h: 1.0,
      border: { type: 'solid', color: 'D8DEE8', pt: 0.5 },
      autoPage: false,
      valign: 'top',
    },
  );
  y += 1.15;

  // Advantages band
  const bandH = 2.5;
  slide.addShape('rect', { x: 0, y, w: PAGE_W_IN, h: bandH, fill: { color: C.primary } });
  let by = y + 0.18;
  slide.addText('WHY DETONEX', {
    x: MARGIN_X,
    y: by,
    w: CONTENT_W,
    h: 0.25,
    fontSize: 10.5,
    bold: true,
    color: C.accent,
    charSpacing: 2,
  });
  by += 0.35;
  const advColW = (CONTENT_W - 0.2) / 2;
  ADVANTAGES.forEach((a, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    slide.addText(
      [
        { text: `${a.title}\n`, options: { fontSize: 9.5, bold: true, color: C.white, breakLine: true } },
        { text: a.description, options: { fontSize: 8.5, color: 'C7D2E0' } },
      ],
      {
        x: MARGIN_X + col * (advColW + 0.2),
        y: by + row * 0.62,
        w: advColW,
        h: 0.6,
        valign: 'top',
      },
    );
  });
  by += 0.62 * Math.ceil(ADVANTAGES.length / 2) + 0.08;

  slide.addShape('rect', {
    x: MARGIN_X,
    y: by,
    w: CONTENT_W,
    h: 0.72,
    fill: { color: '2A3E5C' },
    line: { color: C.accent, width: 1.5 },
  });
  slide.addText(
    [
      {
        text: `${COMPOSITION_OPTIMIZER_CALLOUT.title.toUpperCase()}   [${COMPOSITION_OPTIMIZER_CALLOUT.badge}]\n`,
        options: { fontSize: 9, bold: true, color: C.accent, breakLine: true },
      },
      { text: COMPOSITION_OPTIMIZER_CALLOUT.body, options: { fontSize: 8, color: 'E4E9F1' } },
    ],
    { x: MARGIN_X + 0.15, y: by + 0.06, w: CONTENT_W - 0.3, h: 0.6, valign: 'top' },
  );
  y += bandH + 0.18;

  y = addSectionLabel(slide, 'Contact Us', y);
  const contactH = 1.0;
  slide.addShape('rect', { x: MARGIN_X, y, w: CONTENT_W, h: contactH, line: { color: C.primary, width: 1.5 } });
  const contactLines = [
    { text: `${CONTACT.address}\n`, options: { fontSize: 9, color: C.primary, breakLine: true } },
    { text: `${CONTACT.email}\n`, options: { fontSize: 9.5, bold: true, color: C.primary, breakLine: true } },
    {
      text: CONTACT.contacts.map((c) => `${c.name} \u2014 ${c.phone}`).join('     '),
      options: { fontSize: 9, color: C.primary },
    },
  ];
  slide.addText(contactLines, { x: MARGIN_X + 0.15, y: y + 0.1, w: CONTENT_W - 0.3, h: contactH - 0.2, valign: 'top' });

  addFooter(slide, 2);
}

function addSectionLabel(slide: pptxgen.Slide, label: string, y: number): number {
  slide.addShape('diamond', { x: MARGIN_X, y: y + 0.05, w: 0.08, h: 0.08, fill: { color: C.accent } });
  slide.addText(label.toUpperCase(), {
    x: MARGIN_X + 0.18,
    y,
    w: CONTENT_W - 0.18,
    h: 0.22,
    fontSize: 9.5,
    bold: true,
    color: C.primary,
    charSpacing: 1,
  });
  return y + 0.32;
}

function addFooter(slide: pptxgen.Slide, page: 1 | 2) {
  const y = PAGE_H_IN - 0.45;
  slide.addShape('rect', { x: MARGIN_X, y, w: CONTENT_W, h: 0.03, fill: { color: C.accent } });
  slide.addText(
    [
      { text: `${BRAND.productName} `, options: { fontSize: 8, bold: true, color: C.primary } },
      { text: `by ${BRAND.companyName}`, options: { fontSize: 8, color: C.muted } },
    ],
    { x: MARGIN_X, y: y + 0.07, w: 4, h: 0.25 },
  );
  slide.addText(`Page ${page} of 2`, {
    x: PAGE_W_IN - MARGIN_X - 2,
    y: y + 0.07,
    w: 2,
    h: 0.25,
    align: 'right',
    fontSize: 8,
    color: C.muted,
  });
}
