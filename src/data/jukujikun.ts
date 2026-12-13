// Jukujikun words where splitting readings per kanji produces unnatural output.
// If any kanji in the token exceeds the target level, the entire word is converted to kana.
export const JUKUJIKUN: ReadonlySet<string> = new Set([
  '今日', '明日', '昨日', '一昨日', '明後日', '大人', '一人', '二人', '二十日', '二十歳',
  '今朝', '今年', '去年', '来年', '毎朝', '梅雨', '時雨', '七夕', '土産', '田舎', '果物',
  '眼鏡', '部屋', '海老', '相撲', '寿司', '歌舞伎', '芝居', '玄関', '台所', '風邪', '息子',
  '娘', '伯父', '叔父', '伯母', '叔母', '兄弟', '姉妹', '友達', '若者', '老人', '素人', '玄人',
]);
