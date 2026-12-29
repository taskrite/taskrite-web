// "1 product" / "3 products" in English; Turkish keeps the noun singular after a number ("3 ürün").
export function countLabel(count: number, locale: string, words: { one: string; other: string; tr: string }): string {
  const number = new Intl.NumberFormat(locale).format(count);
  if (locale.toLowerCase().startsWith('tr')) return `${number} ${words.tr}`;
  return `${number} ${new Intl.PluralRules('en').select(count) === 'one' ? words.one : words.other}`;
}
