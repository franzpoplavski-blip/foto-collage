'use strict';

// ---------------------------------------------------------------------------
// Languages: tables and lookup. The texts are in lang/<code>.js, start.js applies them to the page.
// The order of LANGS is the order in the selection (by number of speakers, both kinds of Mandarin together). Missing keys fall back to English, then German.
// Except for German and English, the translations were written by Claude without review by native speakers. Corrections are welcome.
// ---------------------------------------------------------------------------
const LANGS = [
  ['en', 'English'], ['zh', '简体中文'], ['zh_hant', '繁體中文'], ['hi', 'हिन्दी'], ['es', 'Español'], ['ar', 'العربية'],
  ['fr', 'Français'], ['bn', 'বাংলা'], ['pt', 'Português'], ['id', 'Bahasa Indonesia'], ['ur', 'اردو'],
  ['ru', 'Русский'], ['de', 'Deutsch'], ['ja', '日本語'], ['pcm', 'Naijá (Pidgin)'], ['mr', 'मराठी'],
  ['te', 'తెలుగు'], ['tr', 'Türkçe'], ['ta', 'தமிழ்'], ['yue', '粵語（廣東話）'], ['vi', 'Tiếng Việt'],
];
const RTL_LANGS = new Set(['ar', 'ur']);
const HTML_LANG = { zh: 'zh-Hans', zh_hant: 'zh-Hant-TW', yue: 'yue-Hant-HK' };
const INTL_LOCALE = { zh: 'zh-CN', zh_hant: 'zh-TW', yue: 'zh-HK', pcm: 'en-NG' };

const I18N = {};

let lang = 'de';
function t(key, params) {
  let s = (I18N[lang] && I18N[lang][key]) ?? I18N.en[key] ?? I18N.de[key] ?? key;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m));
  return s;
}
function intlLocale() { return INTL_LOCALE[lang] || lang; }
function fmtNum(v, digits) {
  try { return new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: digits }).format(v); }
  catch (_) { return String(Math.round(v * 10 ** digits) / 10 ** digits); }
}
function detectLanguage() {
  try { const saved = localStorage.getItem('fotoCollage.lang'); if (saved && I18N[saved]) return saved; } catch (_) { /* private mode */ }
  const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
  for (const l of list) {
    const low = String(l).toLowerCase();
    if (/^yue/.test(low) || /^zh-(hk|mo)/.test(low) || /^zh-hant-(hk|mo)/.test(low)) return 'yue';
    if (/^zh-(tw|hant)/.test(low)) return 'zh_hant';
    const base = low.split('-')[0];
    if (I18N[base]) return base;
  }
  return 'en';
}
