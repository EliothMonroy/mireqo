import { en } from './en';
import { es } from './es';
import { language } from './language';

export { language, locale } from './language';
/** Every text of Mireqo that a person reads or hears, in the phone's language. */
export const t = { en, es }[language];
