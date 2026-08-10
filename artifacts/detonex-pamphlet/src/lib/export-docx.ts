import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  ImageRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  ShadingType,
  PageBreak,
} from 'docx';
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

const C = BRAND.colors;
const MAX_IMG_W = 560; // px, roughly the printable width of a 6.5in content column

function imageParagraph(loaded: Awaited<ReturnType<typeof loadImageAsset>>, maxW = MAX_IMG_W, maxH = 420) {
  const { w, h } = fitWithin(loaded, maxW, maxH);
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 100 },
    children: [
      new ImageRun({
        type: 'png',
        data: loaded.uint8Array,
        transformation: { width: Math.round(w), height: Math.round(h) },
      }),
    ],
  });
}

function caption(text: string) {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 200 },
    children: [new TextRun({ text, italics: true, size: 18, color: '5B7089' })],
  });
}

function specsTable() {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'D8DEE8' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D8DEE8' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'D8DEE8' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'D8DEE8' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'D8DEE8' },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'D8DEE8' },
    },
    rows: SPECS.map(
      ([label, value]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 32, type: WidthType.PERCENTAGE },
              margins: { top: 80, bottom: 80, left: 100, right: 100 },
              children: [
                new Paragraph({ children: [new TextRun({ text: label, bold: true, color: C.primary, size: 19 })] }),
              ],
            }),
            new TableCell({
              width: { size: 68, type: WidthType.PERCENTAGE },
              margins: { top: 80, bottom: 80, left: 100, right: 100 },
              children: [new Paragraph({ children: [new TextRun({ text: value, color: '5B7089', size: 19 })] })],
            }),
          ],
        }),
    ),
  });
}

function calloutBox(title: string, body: string, accentBorder = true) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: accentBorder
      ? {
          top: { style: BorderStyle.SINGLE, size: 12, color: C.accent },
          bottom: { style: BorderStyle.SINGLE, size: 12, color: C.accent },
          left: { style: BorderStyle.SINGLE, size: 12, color: C.accent },
          right: { style: BorderStyle.SINGLE, size: 12, color: C.accent },
        }
      : undefined,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { type: ShadingType.CLEAR, fill: 'F7EFDD' },
            margins: { top: 150, bottom: 150, left: 200, right: 200 },
            children: [
              new Paragraph({
                spacing: { after: 60 },
                children: [new TextRun({ text: title.toUpperCase(), bold: true, color: C.primary, size: 19 })],
              }),
              new Paragraph({ children: [new TextRun({ text: body, color: C.primary, size: 21 })] }),
            ],
          }),
        ],
      }),
    ],
  });
}

function heading2(text: string) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 300, after: 150 },
    children: [new TextRun({ text, bold: true, color: C.primary })],
  });
}

export async function generatePamphletDocx(): Promise<void> {
  const [input, results, burnProfile, burnRate] = await Promise.all([
    loadImageAsset(inputScreenshot),
    loadImageAsset(resultsScreenshot),
    loadImageAsset(burnProfileChart),
    loadImageAsset(burnRateChart),
  ]);

  const featureParagraphs = FEATURES.flatMap((f) => [
    new Paragraph({
      spacing: { after: 20 },
      children: [new TextRun({ text: f.title, bold: true, color: C.primary, size: 21 })],
    }),
    new Paragraph({
      spacing: { after: 140 },
      children: [new TextRun({ text: f.description, color: '5B7089', size: 20 })],
    }),
  ]);

  const advantageParagraphs = ADVANTAGES.flatMap((a) => [
    new Paragraph({
      bullet: { level: 0 },
      spacing: { after: 20 },
      children: [new TextRun({ text: a.title, bold: true, color: C.primary, size: 21 })],
    }),
    new Paragraph({
      spacing: { after: 140 },
      children: [new TextRun({ text: a.description, color: '5B7089', size: 20 })],
    }),
  ]);

  const doc = new Document({
    styles: {
      default: {
        document: { run: { font: 'Calibri', size: 21, color: '1A2B44' } },
      },
    },
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            spacing: { after: 40 },
            children: [new TextRun({ text: BRAND.companyName, bold: true, color: C.primary, size: 20 })],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({ text: BRAND.brandLine.toUpperCase(), color: '5B7089', size: 16, bold: true }),
            ],
          }),

          new Paragraph({
            heading: HeadingLevel.TITLE,
            spacing: { after: 40 },
            children: [new TextRun({ text: BRAND.productName, bold: true, color: C.primary, size: 56 })],
          }),
          new Paragraph({
            spacing: { after: 160 },
            children: [new TextRun({ text: BRAND.productTagline, bold: true, color: C.accent, size: 20 })],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [new TextRun({ text: HERO.description, color: '1A2B44', size: 22 })],
          }),

          ...HERO.stats.flatMap((s) => [
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 100 },
              children: [
                new TextRun({ text: `${s.value}  `, bold: true, color: C.accent, size: 24 }),
                new TextRun({ text: s.label, color: '5B7089', size: 19 }),
              ],
            }),
          ]),

          new Paragraph({
            spacing: { before: 100, after: 300 },
            children: [
              new TextRun({ text: 'Delivery platforms: ', bold: true, color: C.primary, size: 20 }),
              new TextRun({ text: HERO.platforms.join(', '), color: '5B7089', size: 20 }),
            ],
          }),

          new Paragraph({
            spacing: { after: 200 },
            children: [new TextRun({ text: INTRO_PARAGRAPH, color: '1A2B44', size: 21 })],
          }),

          heading2('Capability Overview'),
          ...featureParagraphs,

          heading2(SOVEREIGN_SECTION.title),
          new Paragraph({
            spacing: { after: 150 },
            children: [
              new TextRun({ text: `${SOVEREIGN_SECTION.body} `, color: '1A2B44', size: 20 }),
              new TextRun({ text: SOVEREIGN_SECTION.boldNote, bold: true, color: C.primary, size: 20 }),
            ],
          }),
          calloutBox(SOVEREIGN_SECTION.callout.title, SOVEREIGN_SECTION.callout.body),

          heading2(INTERFACE_SECTION.title),
          imageParagraph(input),
          caption(INTERFACE_SECTION.caption),

          new Paragraph({ children: [new PageBreak()] }),

          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { after: 200 },
            children: [new TextRun({ text: `${BRAND.productName} \u2014 Technical Overview`, bold: true, color: C.primary })],
          }),

          heading2(RESULTS_SECTION.title),
          imageParagraph(results, MAX_IMG_W, 480),

          heading2(CHARTS_SECTION.title),
          imageParagraph(burnProfile, MAX_IMG_W, 320),
          caption(CHARTS_SECTION.charts[0].caption),
          imageParagraph(burnRate, MAX_IMG_W, 320),
          caption(CHARTS_SECTION.charts[1].caption),

          new Paragraph({ spacing: { before: 100, after: 200 } }),
          calloutBox(ACCURACY_CALLOUT.label, ACCURACY_CALLOUT.body),

          heading2('Specifications'),
          specsTable(),

          heading2('Why DETONEX'),
          ...advantageParagraphs,
          new Paragraph({
            spacing: { before: 100, after: 200 },
            children: [
              new TextRun({
                text: `${COMPOSITION_OPTIMIZER_CALLOUT.title} \u2014 ${COMPOSITION_OPTIMIZER_CALLOUT.badge}`,
                bold: true,
                color: C.primary,
                size: 21,
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 300 },
            children: [new TextRun({ text: COMPOSITION_OPTIMIZER_CALLOUT.body, color: '5B7089', size: 20 })],
          }),

          heading2('Contact Us'),
          new Paragraph({
            spacing: { after: 100 },
            children: [new TextRun({ text: CONTACT.address, color: C.primary, size: 20 })],
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [new TextRun({ text: CONTACT.email, bold: true, color: C.primary, size: 21 })],
          }),
          ...CONTACT.contacts.map(
            (c) =>
              new Paragraph({
                spacing: { after: 60 },
                children: [
                  new TextRun({ text: `${c.name} \u2014 `, bold: true, color: C.primary, size: 20 }),
                  new TextRun({ text: c.phone, color: C.primary, size: 20 }),
                ],
              }),
          ),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, 'DETONEX-Pamphlet.docx');
}
