import textos from './data/textos.json';

export type Lang = 'es' | 'en';
export type Textos = (typeof textos)['es'];
export const t = (lang: Lang): Textos => textos[lang];
