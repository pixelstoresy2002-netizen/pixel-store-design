import Head from 'next/head';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import ServiceNotFound from '@/components/storefront/ServiceNotFound';

export default function MissingPage() {
  const { asPath } = useRouter();
  // Every missing URL initially receives the same statically rendered 404.
  const [serviceMissing, setServiceMissing] = useState(false);
  useEffect(() => { setServiceMissing(asPath.startsWith('/services/')); }, [asPath]);
  return <>
    <Head><title>404 | Pixel Store</title><meta name="robots" content="noindex" /></Head>
    {serviceMissing ? <ServiceNotFound /> : (
      <main className="mx-auto max-w-2xl p-8"><h1>404 — الصفحة غير موجودة</h1>
        <Link href="/catalog">العودة إلى الكتالوج · Browse catalog</Link>
      </main>
    )}
  </>;
}
