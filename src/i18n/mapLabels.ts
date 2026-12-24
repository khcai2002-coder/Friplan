import type { ExpressionSpecification } from 'maplibre-gl';
import type { Locale } from './locales.ts';

export function mapLabelExpression(locale: Locale): ExpressionSpecification {
  const fields = locale === 'zh-CN' ? ['name:zh', 'name', 'name_en']
    : locale === 'zh-Hant' ? ['name:zh-Hant', 'name:zh', 'name', 'name_en']
    : locale === 'en' || locale === 'ms' ? ['name:en', 'name_en', 'name']
    : ['name:' + locale, 'name', 'name_en'];
  return ['coalesce', ...fields.map((field): ['get', string] => ['get', field])];
}

export function usesNameField(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  if (value[0] === 'get' && typeof value[1] === 'string' && /^name($|[:_])/.test(value[1])) return true;
  return value.some(usesNameField);
}
