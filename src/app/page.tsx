import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { HomeEntry } from '@/components/home/HomeEntry';
import { PublicHomepage } from '@/components/marketing/PublicHomepage';
import { JsonLd } from '@/components/seo/JsonLd';
import { LaunchScreen } from '@/components/launch/LaunchScreen';
import { ROOM_CONCEPT_COOKIE, ROOM_CONCEPT_FOR_EVERYONE } from '@/lib/room/concept';
import { earlyDataScript } from '@/lib/earlyData';
import { shareTags, type ShareParams } from '@/lib/shareMetadata';
import {
  HOMEPAGE_FAQ,
  SITE_DESCRIPTION,
  SITE_TITLE,
  faqJsonLd,
  graph,
  openGraphFor,
  softwareApplicationJsonLd,
  twitterFor,
} from '@/lib/seo';

const SEO = { title: SITE_TITLE, description: SITE_DESCRIPTION, path: '/' };

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<ShareParams>;
}): Promise<Metadata> {
  return {
    title: { absolute: SITE_TITLE },
    description: SITE_DESCRIPTION,
    alternates: { canonical: '/' },
    openGraph: openGraphFor(SEO),
    twitter: twitterFor(SEO),
    ...(await shareTags(await searchParams)),
  };
}

const NATIVE_WELCOME_REDIRECT = `(function(){try{var c=window.Capacitor;if(c&&(typeof c.isNativePlatform==='function'?c.isNativePlatform():c.isNative)){location.replace('/welcome'+location.search)}}catch(e){}})();`;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<ShareParams>;
}) {
  const [cookieStore, params] = await Promise.all([cookies(), searchParams]);
  const hasSession = cookieStore.has('token');
  const isGuestPreview = Object.prototype.hasOwnProperty.call(params, 'guest');

  if (hasSession || isGuestPreview) {
    const roomHint =
      ROOM_CONCEPT_FOR_EVERYONE || cookieStore.get(ROOM_CONCEPT_COOKIE)?.value === '1';
    return (
      <>
        {hasSession ? (
          <script dangerouslySetInnerHTML={{ __html: earlyDataScript(roomHint) }} />
        ) : null}
        <LaunchScreen />
        <HomeEntry roomHint={roomHint} />
      </>
    );
  }

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: NATIVE_WELCOME_REDIRECT }} />
      <JsonLd
        data={graph(softwareApplicationJsonLd(), faqJsonLd(HOMEPAGE_FAQ))}
      />
      <PublicHomepage />
    </>
  );
}
