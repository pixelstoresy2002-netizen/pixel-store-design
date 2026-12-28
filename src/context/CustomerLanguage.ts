import { createContext, type Dispatch, type SetStateAction } from 'react';
import type { Language } from '@/types/store';

export const CustomerLanguage = createContext<{ lang: Language; setLang: Dispatch<SetStateAction<Language>> }>({
  lang: 'ar', setLang: () => {},
});
