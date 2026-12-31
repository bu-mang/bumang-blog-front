"use client";

import { useTheme } from "next-themes";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type WidgetType =
  | "banners"
  | "exhibitions"
  | "places"
  | "bookings"
  | "coupons";
interface CamfitSdk {
  init(options: {
    key: string;
    widgetOrigin?: string;
    apiBase?: string;
    theme?: {
      accent?: string;
      radius?: number;
      font?: string;
      dark?: boolean;
    };
  }): { mount(target: HTMLElement, widget: WidgetType): () => void };
}
declare global {
  interface Window {
    CamfitSdk?: CamfitSdk;
  }
}

// 공개 키는 브라우저에 보여도 되는 값이다. 캠핏에 등록한 사이트에서만 동작한다.
// 지금은 시험용 파트너의 키라 2027-01-31 에 만료된다.
const WIDGET_ORIGIN =
  process.env.NEXT_PUBLIC_CAMFIT_WIDGET_ORIGIN ??
  "https://stayfit-widget.pages.dev";
const API_BASE =
  process.env.NEXT_PUBLIC_CAMFIT_API_BASE ??
  "https://api-staging-new.camfit.co.kr";
const KEY =
  process.env.NEXT_PUBLIC_CAMFIT_KEY ??
  "pk_GbXCaMmIQ8D7A3vDsgw31_yQe8nlLLyjzyFo92ML-PQ";

const SECTIONS: { type: WidgetType; title?: string }[] = [
  { type: "banners" },
  { type: "exhibitions", title: "기획전" },
  { type: "places", title: "숙소 예약" },
  { type: "bookings", title: "예약 내역" },
  { type: "coupons", title: "쿠폰" },
];

function Widget({ type }: { type: WidgetType }) {
  const ref = useRef<HTMLDivElement>(null);
  const dark = useTheme().resolvedTheme === "dark";
  useEffect(() => {
    if (!ref.current || !window.CamfitSdk) return;
    return window.CamfitSdk.init({
      key: KEY,
      widgetOrigin: WIDGET_ORIGIN,
      apiBase: API_BASE,
      theme: { dark },
    }).mount(ref.current, type);
  }, [type, dark]);
  return <div ref={ref} />;
}

export default function CamfitWidgets() {
  const [ready, setReady] = useState(false);
  return (
    <>
      <Script
        src={`${WIDGET_ORIGIN}/camfit-widgets.js`}
        onReady={() => setReady(true)}
      />
      {SECTIONS.map(({ type, title }) => (
        <section key={type} className="mt-16 first-of-type:mt-10">
          {title && <h2 className="mb-5 text-2xl font-semibold">{title}</h2>}
          {ready && <Widget type={type} />}
        </section>
      ))}
    </>
  );
}
