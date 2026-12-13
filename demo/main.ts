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
const outputBoxEl = requireElement<HTMLDivElement>('output-box');
const outputLoadingEl = requireElement<HTMLDivElement>('output-loading');
const loadingLabelEl = requireElement<HTMLParagraphElement>('loading-label');
const progressEl = requireElement<HTMLProgressElement>('progress');
const retryBtn = requireElement<HTMLButtonElement>('retry-load');
const outputEl = requireElement<HTMLDivElement>('output');
const errorStatusEl = requireElement<HTMLParagraphElement>('error-status');
const statsEl = requireElement<HTMLParagraphElement>('stats');
const copyBtn = requireElement<HTMLButtonElement>('copy-output');

const INPUT_DEBOUNCE_MS = 200;

let selectedGrade: KanjiLevel = 2;
let latestConvertedText = '';
let isModelReady = false;
let isComposing = false;
let debounceTimer: number | undefined;
let copyFeedbackTimer: number | undefined;
let renderGeneration = 0;

function yieldToMain(): Promise<void> {
  const globalScheduler = (
    globalThis as { scheduler?: { yield?: () => Promise<void> } }
  ).scheduler;
  if (globalScheduler && typeof globalScheduler.yield === 'function') {
    return globalScheduler.yield();
  }
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

function setError(message: string): void {
  errorStatusEl.textContent = message;
  errorStatusEl.hidden = message.length === 0;
}

function renderEmptyState(): void {
  latestConvertedText = '';
  const placeholder = document.createElement('span');
  placeholder.className = 'placeholder';
  placeholder.textContent =
    '原文を入力すると、ここに変換結果が表示されます。ひらがなに変わった部分は色付きで示されます。';
  outputEl.replaceChildren(placeholder);
  statsEl.textContent = '';
  copyBtn.hidden = true;
}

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
    if (selectedGrade === grade) {
      return;
    }
    selectedGrade = grade;
    for (const child of gradesEl.children) {
      child.setAttribute('aria-pressed', 'false');
    }
    button.setAttribute('aria-pressed', 'true');

    if (isModelReady) {
      window.clearTimeout(debounceTimer);
      void runNormalize(true);
    }
  });

  gradesEl.appendChild(button);
}

const normalizer = new KanjiNormalizer({
  onProgress(label, fraction) {
    if (fraction == null) {
      loadingLabelEl.textContent = `モデルを読み込んでいます… (${label})`;
      progressEl.removeAttribute('value');
      return;
    }
    const percent = Math.round(fraction * 100);
    loadingLabelEl.textContent = `モデルを読み込んでいます… ${percent}% (${label})`;
    progressEl.value = percent;
  },
});

async function runNormalize(yieldFirst = false): Promise<void> {
  if (!isModelReady) {
    return;
  }

  const generation = ++renderGeneration;
  if (yieldFirst) {
    await yieldToMain();
    if (generation !== renderGeneration) {
      return;
    }
  }

  const text = inputEl.value;
  if (text.length === 0) {
    setError('');
    renderEmptyState();
    return;
  }

  try {
    const grade = selectedGrade;
    const result = await normalizer.normalize(text, grade);
    if (generation !== renderGeneration) {
      return;
    }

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

    const levelInfo = LEVELS.find((l) => l.grade === grade);
    const levelLabel = levelInfo ? levelInfo.label : String(grade);
    statsEl.textContent =
      `${levelLabel}までに習う漢字で表記（変換した漢字 ${result.stats.convertedKanji}字 / 全漢字 ${result.stats.totalKanji}字）`;
    copyBtn.hidden = result.text.length === 0;
    copyBtn.textContent = '結果をコピー';
    setError('');
  } catch (err: unknown) {
    if (generation !== renderGeneration) {
      return;
    }
    const message = err instanceof Error ? err.message : String(err);
    setError(`エラーが発生しました: ${message}`);
  }
}

function scheduleNormalize(): void {
  if (!isModelReady) {
    return;
  }
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    void runNormalize(false);
  }, INPUT_DEBOUNCE_MS);
}

async function initializeModel(): Promise<void> {
  setError('');
  outputBoxEl.setAttribute('aria-busy', 'true');
  outputLoadingEl.hidden = false;
  outputEl.hidden = true;
  progressEl.hidden = false;
  progressEl.value = 0;
  loadingLabelEl.textContent = 'モデルを読み込んでいます…';
  retryBtn.hidden = true;

  try {
    await normalizer.init();
    isModelReady = true;
    outputBoxEl.setAttribute('aria-busy', 'false');
    outputLoadingEl.hidden = true;
    outputEl.hidden = false;
    await runNormalize(false);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    outputBoxEl.setAttribute('aria-busy', 'false');
    progressEl.hidden = true;
    loadingLabelEl.textContent = 'モデルの読み込みに失敗しました。';
    retryBtn.hidden = false;
    setError(`エラーが発生しました: ${message}`);
  }
}

inputEl.addEventListener('compositionstart', () => {
  isComposing = true;
});

inputEl.addEventListener('compositionend', () => {
  isComposing = false;
  scheduleNormalize();
});

inputEl.addEventListener('input', (event) => {
  if (isComposing || (event instanceof InputEvent && event.isComposing)) {
    return;
  }
  scheduleNormalize();
});

retryBtn.addEventListener('click', () => {
  void initializeModel();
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
    setError('クリップボードへのコピーに失敗しました。手動で選択してコピーしてください。');
  }
});

void initializeModel();
