import { KanjiNormalizer, LEVELS, type KanjiLevel } from '../src/index.js';

function requireElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Required element #${id} not found`);
  }
  return el as T;
}

const inputEl = requireElement<HTMLTextAreaElement>('input');
const gradesEl = requireElement<HTMLDivElement>('grades');
const convertBtn = requireElement<HTMLButtonElement>('convert');
const statusEl = requireElement<HTMLDivElement>('status');
const progressEl = requireElement<HTMLDivElement>('progress');
const outputEl = requireElement<HTMLDivElement>('output');
const statsEl = requireElement<HTMLDivElement>('stats');
const barEl = progressEl.firstElementChild as HTMLElement | null;

let selectedGrade: KanjiLevel = 2;

for (const { grade, label, count } of LEVELS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  const countSpan = document.createElement('span');
  countSpan.className = 'mono';
  countSpan.textContent = `${count}字`;
  button.appendChild(countSpan);

  button.setAttribute('aria-pressed', String(grade === selectedGrade));
  button.addEventListener('click', () => {
    selectedGrade = grade;
    for (const child of gradesEl.children) {
      child.setAttribute('aria-pressed', 'false');
    }
    button.setAttribute('aria-pressed', 'true');
  });
  gradesEl.appendChild(button);
}

const normalizer = new KanjiNormalizer({
  onProgress(label, fraction) {
    statusEl.textContent =
      label + (fraction != null ? ` ${Math.round(fraction * 100)}%` : '');
    progressEl.style.display = fraction != null && fraction < 1 ? 'block' : 'none';
    if (fraction != null && barEl) {
      barEl.style.width = `${fraction * 100}%`;
    }
  },
});

convertBtn.addEventListener('click', async () => {
  convertBtn.disabled = true;
  try {
    const result = await normalizer.normalize(inputEl.value, selectedGrade);
    outputEl.replaceChildren(
      ...result.segments.map((segment) => {
        if (!segment.converted) {
          return document.createTextNode(segment.text);
        }
        const span = document.createElement('span');
        span.className = 'converted';
        span.textContent = segment.text;
        if (segment.original) {
          span.title = segment.original;
        }
        return span;
      }),
    );

    const levelInfo = LEVELS.find((l) => l.grade === selectedGrade);
    const levelLabel = levelInfo ? levelInfo.label : String(selectedGrade);
    statsEl.textContent =
      `${levelLabel}までに習う漢字で表記 / 変換した漢字 ${result.stats.convertedKanji}字 / 全漢字 ${result.stats.totalKanji}字`;
    statusEl.textContent = '';
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    statusEl.textContent = `エラー: ${message}`;
  } finally {
    convertBtn.disabled = false;
  }
});
