import { headers } from 'next/headers';
import Link from 'next/link';
import Image from 'next/image';
import QRCode from 'qrcode';
import { ArrowRight, ArrowUpRight, ChevronDown, Smartphone } from 'lucide-react';
import { PondWordmark } from '@/components/ui/PondWordmark';
import { APP_STORE_URL, detectMobileOS, PLAY_STORE_URL, WEB_APP_URL } from '@/lib/appStores';
import { HOMEPAGE_FAQ } from '@/lib/seo';
import { MarketingThemeToggle } from './MarketingThemeToggle';
import { PondDemo } from './PondDemo';
import s from './PondHome.module.css';

const sections = [
  ['#how-it-works', 'Tasks'], ['#focus', 'Focus timer'], ['#leap', 'Weekly Leap'],
  ['#wardrobe', 'Wardrobe'], ['/pricing', 'Pricing'], ['#faq', 'FAQ'],
];

function Wordmark() {
  return <a href="#top" aria-label="Frogress home" className={s.logo}><PondWordmark curved /></a>;
}

export async function PublicHomepage() {
  const os = detectMobileOS((await headers()).get('user-agent') ?? '');
  const store = os === 'ios' ? 'App Store' : os === 'android' && PLAY_STORE_URL ? 'Google Play' : null;
  const phoneLink = WEB_APP_URL.replace(/\/$/, '') + '/get-app';
  const qr = !os && await QRCode.toDataURL(phoneLink, {
    width: 240, margin: 2, color: { dark: '#133c30', light: '#ffffff' },
  });
  const web = <Link href="/welcome" className={store ? s.secondary : s.primary}>
    {store ? 'Use browser' : 'Start free on web'} <ArrowRight size={19} />
  </Link>;
  const download = store && <a className={s.primary} href="/get-app">
    <Smartphone size={19} /> {store === 'App Store' ? 'Get the iOS app' : 'Get on Google Play'}
  </a>;

  return (
    <div data-public-home id="top" className={s.page}>
      <a className={s.skip} href="#how-it-works">Skip to the task demo</a>
      <header className={s.header}>
        <Wordmark />
        <nav aria-label="Explore Frogress">
          {sections.map(([href, title]) => <a key={href} href={href}>{title}</a>)}
        </nav>
        <div className={s.account}>
          <MarketingThemeToggle />
          <Link href="/login" className={s.signIn}>Sign in</Link>
        </div>
      </header>

      <PondDemo>
        <div className={s.intro}>
          <h1>A to-do list that <span>feeds a frog.<svg aria-hidden viewBox="0 0 360 20" preserveAspectRatio="none">
            <path fill="currentColor" d="M2 16Q90 -5 240 3Q307 5 357 16Q361 19 353 19Q194 4 9 20Q-4 21 2 16Z" />
          </svg></span></h1>
          <p>Plan your day, build habits and focus on one task at a time.{' '}<br />
            Every task you finish gives your pet frog a fly to catch.</p>
          <div className={s.actions}>
            {download}{web}
            {!os && <a href="#get-app" className={s.secondary}><Smartphone size={19} /> Get the app</a>}
          </div>
        </div>
      </PondDemo>

      <section id="habits" className={s.habits}>
        <h2>What would you like to do more often?</h2>
        <div>
          <article>
            <Image unoptimized src="/recap/bicycle.webp" alt="" width={210} height={190} />
            <h3>Ride to work</h3>
            <p>Set a repeating task for the mornings you ride. Add a reminder for when it’s time to leave.</p>
          </article>
          <article>
            <Image unoptimized src="/recap/reader.webp" alt="" width={210} height={190} />
            <h3>Read with a friend</h3>
            <p>Share a reading goal with a buddy. Each of you checks in separately and sees when the other finishes.</p>
          </article>
          <article>
            <Image unoptimized src="/recap/gardener.webp" alt="" width={210} height={190} />
            <h3>Keep the plants alive</h3>
            <p>Check your weekly recap to see which days you followed through. Pin a plan for next week.</p>
          </article>
        </div>
      </section>

      <section id="faq" className={s.faq}>
        <div>
          <h2>Still curious?</h2>
          <p>Need help with your frog or your account?</p>
          <Link className={s.textLink} href="/support">Visit support <ArrowUpRight size={18} /></Link>
        </div>
        <div>
          {HOMEPAGE_FAQ.map(item => <details key={item.question}>
            <summary>{item.question}<ChevronDown size={21} /></summary>
            <p>{item.answer}</p>
          </details>)}
        </div>
      </section>

      <section className={s.start} id="get-app">
        <div>
          <h2>Take your frog with you.</h2>
          <p>Start free and sign in with the same account on your phone and computer. Your tasks, frog and outfits stay in sync.</p>
          <div className={s.actions}>{download}{web}</div>
          {!os && <div className={s.stores}>
            <a href={APP_STORE_URL}>App Store <ArrowUpRight size={16} /></a>
            {PLAY_STORE_URL ? <a href={PLAY_STORE_URL}>Google Play <ArrowUpRight size={16} /></a> :
              <Link href="/welcome">Use Android browser <ArrowUpRight size={16} /></Link>}
          </div>}
        </div>
        {qr && <div className={s.scan}>
          <Image unoptimized src={qr} alt="Scan to open Frogress on your phone" width={166} height={166} />
          <strong>Scan with your phone</strong>
        </div>}
      </section>
      <footer className={s.footer}>
        <Wordmark />
        <nav aria-label="Footer">
          <Link href="/pricing">Pricing</Link>
          <Link href="/support">Support</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/refund-policy">Refund policy</Link>
          <a href="https://www.instagram.com/getfrogress">Instagram</a>
          <a href="mailto:help@frogress.com">Contact</a>
        </nav>
      </footer>
    </div>
  );
}
