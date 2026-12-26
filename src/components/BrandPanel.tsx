import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import heroImageSrc from '../assets/images/atx_portal_architecture_1798289646748.jpg';

const HERO_IMAGE_SRC = heroImageSrc;

export function BrandPanel() {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <aside className="relative hidden lg:flex lg:col-span-5 flex-col justify-between overflow-hidden bg-[#0f172a] text-white min-h-screen">
      {imageFailed ? (
        <div className="absolute inset-0 bg-gradient-to-br from-[#0f172a] via-[#172554] to-[#020617]" />
      ) : (
        <img
          src={HERO_IMAGE_SRC}
          alt="معماری فضای مهندسی تیم ای تی اکس"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-[#090d16]/94 via-[#090d16]/44 to-[#090d16]/25" />
      <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#090d16]/82 via-[#090d16]/35 to-transparent" />

      <div className="relative z-10 flex items-center gap-3 p-10">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#090d16]/55 backdrop-blur-sm border border-white/25">
          <ShieldCheck className="h-5 w-5 text-white" strokeWidth={1.8} />
        </div>
        <span className="text-lg font-bold tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] whitespace-nowrap shrink-0">
          تیم ای تی اکس
        </span>
      </div>

      <div className="relative z-10 p-10 pt-0 space-y-5">
        <h2 className="text-3xl font-bold leading-[1.35] text-white [text-wrap:balance]">
          سامانه سفارش خدمات تیم ای تی اکس
        </h2>
        <div className="h-px w-16 bg-white/30" />
        <p className="text-sm text-slate-200/90 leading-7 max-w-sm">
          سفارش بات، سایت، اپلیکیشن و طراحی گرافیک، تدوین و انیمیشن با ارتباط مستقیم و پیگیری لحظه‌ای.
        </p>
        <div className="pt-2 flex items-center gap-3 text-xs text-slate-300/85">
          <span>ورود امن با گوگل</span>
          <span aria-hidden="true">·</span>
          <span>پیگیری سفارش</span>
          <span aria-hidden="true">·</span>
          <span>گفتگوی مستقیم</span>
        </div>
      </div>
    </aside>
  );
}
