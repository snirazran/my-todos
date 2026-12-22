import { PondGarden, PondLilyPad, PondWater } from '@/components/auth/FirstPond';
import pond from '@/components/auth/FirstPond.module.css';
import { cn } from '@/lib/utils';
import type { ReactNode, Ref } from 'react';

const INK = '#050305';
const GREEN = '#91da70';
const BLUSH = '#fbb0ae';

function Scene({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 -40 500 264"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="launch-layer"
    >
      {children}
    </svg>
  );
}

function FrogLayer({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('launch-part', className)}>
      <Scene>
        <g transform="translate(122.5 -22.4) scale(.3058)">{children}</g>
      </Scene>
    </div>
  );
}

function Spark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('launch-spark absolute overflow-visible', className)}>
      <path
        d="M12 1.5c1.2 6.2 4.3 9.3 10.5 10.5-6.2 1.2-9.3 4.3-10.5 10.5C10.8 16.3 7.7 13.2 1.5 12 7.7 10.8 10.8 7.7 12 1.5Z"
        fill="#ffda57"
        stroke="#cf8214"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LaunchFrog({ ref, winking }: { ref?: Ref<HTMLDivElement>; winking: boolean }) {
  return (
    <div ref={ref} aria-hidden className={cn('launch-part select-none', pond.palette)}>
      <Scene>
        <PondWater />
        <PondGarden bloom secondBloom={winking} />
      </Scene>
      <div data-settle="" className="launch-part launch-float">
        <Scene>
          <PondLilyPad />
        </Scene>
        <div className="launch-part launch-frog">
          <div data-settle="" className="launch-part launch-bounce">
            <FrogLayer>
              <path
                d="M120 487 104 380C104 330 128 270 164 237C148 195 156 148 182 122C205 98 235 94 262 96C295 100 320 120 337 143C390 133 480 130 532 154C560 122 600 114 625 118C680 126 708 175 692 240C718 280 738 330 732 385L720 487Z"
                fill={GREEN}
              />
              <path d="M196 487C196 340 300 253 437 253C560 253 650 330 680 487Z" fill="white" />
              <path
                d="M120 487 104 380C104 330 128 270 164 237C148 195 156 148 182 122C205 98 235 94 262 96C295 100 320 120 337 143C390 133 480 130 532 154C560 122 600 114 625 118C680 126 708 175 692 240C718 280 738 330 732 385L720 487Z"
                stroke={INK}
                strokeWidth="12"
              />
              <ellipse cx="217" cy="267" rx="22" ry="14" fill={BLUSH} />
            </FrogLayer>
            <FrogLayer className="launch-cheek-right">
              <ellipse cx="640" cy="267" rx="23" ry="14" fill={BLUSH} />
            </FrogLayer>
            <FrogLayer className="launch-mouth">
              <path d="M362 193Q425 246 482 204" stroke={INK} strokeWidth="12" />
            </FrogLayer>
            <div data-settle="" className="launch-part launch-gaze">
              <FrogLayer className="launch-eye-left">
                <ellipse cx="249" cy="185" rx="36.5" ry="40" fill={INK} />
              </FrogLayer>
              <FrogLayer className="launch-eye-right">
                <ellipse cx="616" cy="191" rx="37" ry="40" fill={INK} />
              </FrogLayer>
            </div>
            <FrogLayer className="launch-wink">
              <path d="M650 170 584 190 646 214" stroke={INK} strokeWidth="14" />
            </FrogLayer>
          </div>
        </div>
        <FrogLayer>
          <g fill={GREEN} stroke={INK} strokeWidth="12">
            <path d="M28 462C28 412 72 384 113 384C165 384 208 425 207 467C206 500 194 523 152 509C120 526 88 522 80 494C58 502 28 502 28 462Z" />
            <path d="M626 462C626 412 670 382 718 382C772 382 806 420 806 462C807 500 790 505 757 498C725 524 694 522 685 499C650 515 626 500 626 462Z" />
          </g>
        </FrogLayer>
        <Spark className="left-[71%] top-[4%] w-[7.5%]" />
        <Spark className="launch-spark-late left-[77.5%] top-[14%] w-[4.5%]" />
      </div>
    </div>
  );
}
