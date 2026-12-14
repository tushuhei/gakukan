import { KanjiNormalizer, LEVELS, type KanjiLevel } from '../src/index.js';
import {
  DEFAULT_GRADE,
  MAX_SHARE_TEXT_LENGTH,
  buildGradeOnlyUrl,
  buildShareMessage,
  buildShareUrl,
  buildXShareIntentUrl,
  parseShareParams,
} from './share.js';

interface SamplePreset {
  readonly label: string;
  readonly grade: KanjiLevel;
  readonly text: string;
}

const SAMPLE_PRESETS: Record<string, SamplePreset> = {
  newsletter: {
    label: '学級通信',
    grade: 2,
    text: '保護者の皆さまへ。来週の火曜日は、学校の体育館で音楽発表会を行います。子どもたちは毎日一生懸命練習に取り組んでいます。温かいご声援をよろしくお願いします。',
  },
  notice: {
    label: 'おたより',
    grade: 1,
    text: '明日は公園へ遠足に行きます。水筒とお弁当、ハンカチを忘れずに持ってきてください。雨が降った場合は、教室で楽しいゲームをします。',
  },
  workshop: {
    label: 'ワークショップ案内',
    grade: 3,
    text: '夏休み工作ワークショップのお知らせ。身近な材料を使って、オリジナルの日時計を作ります。太陽の動きや影の長さを観察しながら、楽しく仕組みを学びましょう。',
  },
};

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
const actionStatusEl = requireElement<HTMLParagraphElement>('action-status');
const statsEl = requireElement<HTMLParagraphElement>('stats');
const copyBtn = requireElement<HTMLButtonElement>('copy-output');
const shareBtn = requireElement<HTMLButtonElement>('share-output');
const shareXLink = requireElement<HTMLAnchorElement>('share-x');
const copyLinkBtn = requireElement<HTMLButtonElement>('copy-link');

const INPUT_DEBOUNCE_MS = 200;
const STATUS_CLEAR_MS = 4000;

const initialParams = parseShareParams(window.location.search, DEFAULT_GRADE);
let selectedGrade: KanjiLevel = initialParams.grade;
if (initialParams.text !== null) {
  inputEl.value = initialParams.text;
}

let latestConvertedText = '';
let isModelReady = false;
let isComposing = false;
let debounceTimer: number | undefined;
let copyFeedbackTimer: number | undefined;
let statusClearTimer: number | undefined;
let lastStatusMessage = '';
let renderGeneration = 0;

const gradeButtons = new Map<KanjiLevel, HTMLButtonElement>();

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

/** Announce polite status feedback for copy/share/preset actions. */
function announceStatus(message: string): void {
  window.clearTimeout(statusClearTimer);
  let nextMessage = message;
  // Append a non-breaking space on repeated identical messages so VoiceOver re-announces them.
  if (nextMessage === lastStatusMessage) {
    nextMessage += '\u00A0';
  }
  lastStatusMessage = nextMessage;
  actionStatusEl.textContent = '';
  window.requestAnimationFrame(() => {
    actionStatusEl.textContent = nextMessage;
  });
  statusClearTimer = window.setTimeout(() => {
    actionStatusEl.textContent = '';
  }, STATUS_CLEAR_MS);
}

function syncGradeUrl(): void {
  try {
    const nextUrl = buildGradeOnlyUrl(window.location.href, selectedGrade);
    window.history.replaceState(null, '', nextUrl);
  } catch {
    // Ignore history errors in restricted origins (e.g., file:// or opaque origins).
  }
}

function updateXShareLink(): void {
  const share = buildShareUrl(window.location.href, selectedGrade, inputEl.value);
  shareXLink.href = buildXShareIntentUrl(share.url, selectedGrade);
}

function setSelectedGrade(grade: KanjiLevel, updateUrl = true): void {
  selectedGrade = grade;
  for (const [btnGrade, btn] of gradeButtons) {
    btn.setAttribute('aria-pressed', String(btnGrade === grade));
  }
  if (updateUrl) {
    syncGradeUrl();
  }
  updateXShareLink();
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy copy below.
    }
  }

  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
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
    setSelectedGrade(grade, true);

    if (isModelReady) {
      window.clearTimeout(debounceTimer);
      void runNormalize(true);
    }
  });

  gradeButtons.set(grade, button);
  gradesEl.appendChild(button);
}

updateXShareLink();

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
  updateXShareLink();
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
  const ok = await copyToClipboard(latestConvertedText);
  if (ok) {
    setError('');
    copyBtn.textContent = 'コピーしました';
    announceStatus('変換結果をコピーしました。');
    window.clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = window.setTimeout(() => {
      copyBtn.textContent = '結果をコピー';
    }, 2000);
  } else {
    setError('クリップボードへのコピーに失敗しました。手動で選択してコピーしてください。');
  }
});

async function copyShareUrl(): Promise<void> {
  const share = buildShareUrl(window.location.href, selectedGrade, inputEl.value);
  const ok = await copyToClipboard(share.url);
  if (!ok) {
    setError('共有リンクのコピーに失敗しました。ブラウザのアドレスバーからコピーしてください。');
    return;
  }
  setError('');
  if (share.truncated) {
    announceStatus(
      `文章が${MAX_SHARE_TEXT_LENGTH}文字を超えているため、学年のみを含む共有リンクをコピーしました。`,
    );
  } else {
    announceStatus('共有リンクをコピーしました。');
  }
}

copyLinkBtn.addEventListener('click', () => {
  void copyShareUrl();
});

shareBtn.addEventListener('click', async () => {
  const share = buildShareUrl(window.location.href, selectedGrade, inputEl.value);
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: document.title,
        text: buildShareMessage(selectedGrade),
        url: share.url,
      });
      setError('');
      if (share.truncated) {
        announceStatus(
          `文章が${MAX_SHARE_TEXT_LENGTH}文字を超えているため、学年のみを含むリンクをシェアしました。`,
        );
      } else {
        announceStatus('共有シートを開きました。');
      }
      return;
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      // Fall back to copying the share link if Web Share fails.
    }
  }
  await copyShareUrl();
});

shareXLink.addEventListener('click', () => {
  const share = buildShareUrl(window.location.href, selectedGrade, inputEl.value);
  shareXLink.href = buildXShareIntentUrl(share.url, selectedGrade);
  if (share.truncated) {
    announceStatus(
      `文章が${MAX_SHARE_TEXT_LENGTH}文字を超えているため、学年のみを含むリンクでXの投稿画面を開きます。`,
    );
  }
});

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-preset]')) {
  button.addEventListener('click', () => {
    const key = button.dataset.preset;
    if (!key) {
      return;
    }
    const preset = SAMPLE_PRESETS[key];
    if (!preset) {
      return;
    }
    inputEl.value = preset.text;
    setSelectedGrade(preset.grade, true);
    const levelInfo = LEVELS.find((l) => l.grade === preset.grade);
    const levelLabel = levelInfo ? levelInfo.label : String(preset.grade);
    announceStatus(`「${preset.label}」の例文（${levelLabel}）を読み込みました。`);

    if (isModelReady) {
      window.clearTimeout(debounceTimer);
      void runNormalize(false);
    }
  });
}

void initializeModel();
