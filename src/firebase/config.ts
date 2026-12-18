import { isRealMode as checkRealMode } from './mode';

export const isRealMode = checkRealMode(import.meta.env);
