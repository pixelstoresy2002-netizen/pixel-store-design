import { storefrontPage } from '@/lib/storefront-page';
import React from 'react';
import { ContactPage } from '@/components/storefront/ContactPage';
import { useStore } from '@/context/StoreContext';

export default function ContactRoutePage() {
  const { lang, settings } = useStore();

  return (
    <ContactPage lang={lang} settings={settings} />
  );
}

export const getServerSideProps = storefrontPage('contact');
