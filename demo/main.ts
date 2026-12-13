import { KanjiNormalizer, LEVELS, type KanjiLevel } from '../src/index.js';

function requireElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Required element #${id} not found`);
  }
  return el as T;
}

function createCheckIcon(): SVGSVGElement {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2.5');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  path.setAttribute('d', 'M3.5 8.5 6.5 11.5 12.5 5');
  svg.appendChild(path);

  return svg;
}

const inputEl = requireElement<HTMLTextAreaElement>('input');
const gradesEl = requireElement<HTMLDivElement>('grades');
const convertBtn = requireElement<HTMLButtonElement>('convert');
const statusEl = requireElement<HTMLParagraphElement>('status');
const progressEl = requireElement<HTMLProgressElement>('progress');
const outputEl = requireElement<HTMLDivElement>('output');
const statsEl = requireElement<HTMLParagraphElement>('stats');
const copyBtn = requireElement<HTMLButtonElement>('copy-output');

let selectedGrade: KanjiLevel = 2;
let latestConvertedText = '';
let copyFeedbackTimer: number | undefined;

for (const { grade, label, count } of LEVELS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'grade-button';

  const checkBadge = document.createElement('span');
  checkBadge.className = 'grade-check';
  checkBadge.setAttribute('aria-hidden', 'true');
  checkBadge.appendChild(createCheckIcon());

  const nameSpan = document.createElement('span');
  nameSpan.className = 'grade-name';
  nameSpan.textContent = label;

  const countSpan = document.createElement('span');
  countSpan.className = 'grade-count';
  countSpan.textContent = `${count.toLocaleString('ja-JP')}字`;

  button.append(checkBadge, nameSpan, countSpan);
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

function setStatus(message: string, isError = false): void {
  statusEl.textContent = message;
  statusEl.classList.toggle('is-error', isError);
  statusEl.setAttribute('role', isError ? 'alert' : 'status');
}

const normalizer = new KanjiNormalizer({
  onProgress(label, fraction) {
    setStatus(
      label + (fraction != null ? ` ${Math.round(fraction * 100)}%` : ''),
      false,
    );
    const isInProgress = fraction != null && fraction < 1;
    progressEl.hidden = !isInProgress;
    if (fraction != null) {
      progressEl.value = Math.round(fraction * 100);
    }
  },
});

convertBtn.addEventListener('click', async () => {
  convertBtn.disabled = true;
  convertBtn.textContent = '変換しています…';
  setStatus('', false);

  try {
    const result = await normalizer.normalize(inputEl.value, selectedGrade);
    latestConvertedText = result.text;

    outputEl.replaceChildren(
      ...result.segments.map((segment) => {
        if (!segment.converted) {
          return document.createTextNode(segment.text);
        }
        const mark = document.createElement('mark');
        mark.className = 'converted';
        mark.textContent = segment.text;
        if (segment.original) {
          mark.title = `元の漢字: ${segment.original}`;
        }
        return mark;
      }),
    );

    const levelInfo = LEVELS.find((l) => l.grade === selectedGrade);
    const levelLabel = levelInfo ? levelInfo.label : String(selectedGrade);
    statsEl.textContent =
      `${levelLabel}までに習う漢字で表記（変換した漢字 ${result.stats.convertedKanji}字 / 全漢字 ${result.stats.totalKanji}字）`;
    copyBtn.hidden = result.text.length === 0;
    copyBtn.textContent = '結果をコピー';
    progressEl.hidden = true;
    setStatus('', false);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    progressEl.hidden = true;
    setStatus(`エラーが発生しました: ${message}`, true);
  } finally {
    convertBtn.disabled = false;
    convertBtn.textContent = '変換する';
  }
});

copyBtn.addEventListener('click', async () => {
  if (!latestConvertedText) {
    return;
  }
  try {
    await navigator.clipboard.writeText(latestConvertedText);
    copyBtn.textContent = 'コピーしました';
    window.clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = window.setTimeout(() => {
      copyBtn.textContent = '結果をコピー';
    }, 2000);
  } catch {
    setStatus('クリップボードへのコピーに失敗しました。手動で選択してコピーしてください。', true);
  }
});
