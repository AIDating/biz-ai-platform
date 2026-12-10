import type { CSSProperties } from "react";
import Link from "next/link";
import { LocaleSwitch } from "@/components/locale-switch";
import type { Locale } from "@/i18n";
import type { ro } from "@/i18n/ro";
import type { HomepagePrice } from "@/lib/bnr";
import { HomepageV1Motion } from "./homepage-v1-motion";

type Dict = typeof ro;

export function HomepageV1({
  dict,
  locale,
  loggedIn,
  prices,
}: {
  dict: Dict;
  locale: Locale;
  loggedIn: boolean;
  prices: { store: HomepagePrice; premium: HomepagePrice };
}) {
  const t = dict.homepage;
  return (
    <div className="rl-v1">
      <HomepageV1Motion />
<div className="scroll-progress" aria-hidden="true"><span></span></div>
<header className="site-header load" style={{ "--d": "0ms" } as CSSProperties}>
  <div className="wrap header-inner">
    <Link className="logo" href="/" aria-label={dict.brand}><span className="logo-red">Red</span><span className="logo-ink">Line</span></Link>
    <nav className="nav" aria-label={t.navLabel}>
      <a href="#ce-face">{t.menuPlatform}</a>
      <a href="#cum">{t.menuHow}</a>
      <a href="#preturi">{t.menuPricing}</a>
      <a href="#planuri">{t.menuPlans}</a>
    </nav>
    <div className="header-cta">
      {loggedIn ? (
        <Link className="btn btn-dark" href="/dashboard">{dict.nav.dashboard}</Link>
      ) : (
        <Link className="btn btn-ghost" href="/login">{dict.nav.login}</Link>
      )}
      <div className="rl-locale"><LocaleSwitch locale={locale} label={dict.localeLabel} prominent /></div>
    </div>
  </div>
</header>
<main>
<section className="hero">
  <div className="v1-grid-bg" aria-hidden="true"></div>
  <div className="wrap hero-grid">
    <div className="hero-copy">
      <span className="hero-rule"></span>
      <p className="eyebrow load" style={{ "--d": "250ms", marginTop: "22px" } as CSSProperties}>{t.eyebrow}</p>
      <h1>
        <span className="ln" style={{ "--i": "0" } as CSSProperties}><span>{t.line1}</span></span>
        <span className="ln" style={{ "--i": "1" } as CSSProperties}><span>{t.line2Before}<span className="accent">{t.line2Accent}</span>{t.line2After}</span></span>
        <span className="ln" style={{ "--i": "2" } as CSSProperties}><span>{t.line3}</span></span>
      </h1>
      <div className="hero-audience load" style={{ "--d": "700ms" } as CSSProperties}>
        <p className="hero-audience-label">{t.forLabel}</p>
        <ul className="hero-audience-grid">
          <li className="load" style={{ "--d": "760ms" } as CSSProperties}><span className="hero-audience-k">{t.audBeauty}</span><span className="hero-audience-v">{t.audBeautyV}</span></li>
          <li className="load" style={{ "--d": "820ms" } as CSSProperties}><span className="hero-audience-k">{t.audFood}</span><span className="hero-audience-v">{t.audFoodV}</span></li>
          <li className="load" style={{ "--d": "880ms" } as CSSProperties}><span className="hero-audience-k">{t.audEdu}</span><span className="hero-audience-v">{t.audEduV}</span></li>
          <li className="load" style={{ "--d": "940ms" } as CSSProperties}><span className="hero-audience-k">{t.audServices}</span><span className="hero-audience-v">{t.audServicesV}</span></li>
          <li className="load" style={{ "--d": "1000ms" } as CSSProperties}><span className="hero-audience-k">{t.audCommerce}</span><span className="hero-audience-v">{t.audCommerceV}</span></li>
        </ul>
      </div>
      <p className="det load" style={{ "--d": "820ms" } as CSSProperties}>{t.heroDetail}</p>
      <div className="hero-cta load" style={{ "--d": "950ms" } as CSSProperties}>
        <Link className="btn btn-red btn-lg" href="/signup">{dict.nav.signup} <span className="arr"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></span></Link>
        <button type="button" className="btn btn-outline btn-lg" data-demo-open aria-haspopup="dialog" aria-controls="demo-lightbox">{t.tryDemo}</button>
      </div>
      <div className="hero-meta load" style={{ "--d": "1100ms" } as CSSProperties}>
        <div><b>{t.plansCount}</b><span>{t.plansPair}</span></div>
        <div>
          <b>
            {prices.store.main}
            {prices.store.original ? <small className="price-original">{prices.store.original}</small> : null}
          </b>
          <span>{t.perMonthProducts}</span>
        </div>
        <div>
          <b>
            {prices.premium.main}
            {prices.premium.original ? <small className="price-original">{prices.premium.original}</small> : null}
            {prices.premium.premium ? <em className="price-premium">Premium</em> : null}
          </b>
          <span>{t.perMonthServices}</span>
        </div>
      </div>
    </div>

    <div className="hero-visual cap hv-cycle" style={{ "--loop": "10s" } as CSSProperties} aria-label={t.heroVisualLabel}>
      <div className="hv-frame">
        <div className="hv-top"><i></i><i></i><i></i><span>{t.heroPanel}</span></div>
        <div className="hv-body">
          <div className="hv-side"><i></i><i></i><i></i><i></i><i></i><i></i></div>
          <div className="hv-main">
            <div className="hv-row">
              <div className="hv-stat"><span>{t.statNew}</span><i></i></div>
              <div className="hv-stat"><span>{t.statToday}</span><i></i></div>
              <div className="hv-stat"><span>{t.statChats}</span><i></i></div>
            </div>
            <div className="hv-illus" aria-hidden="true">
              <div className="hv-ill hv-ill-video">
                <div className="hv-ill-head"><span className="hv-ill-dot"></span>{t.illVideo}</div>
                <div className="hv-ill-body">
                  <div className="hv-vframe">
                    <span className="hv-vshim"></span>
                    <span className="hv-vplay"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"></path></svg></span>
                    <span className="hv-vspark"><svg viewBox="0 0 24 24"><path d="M12 2l1.8 5.6L19.5 9l-5.7 1.4L12 16l-1.8-5.6L4.5 9l5.7-1.4z"></path><path d="M19 15l.7 2.1 2.1.7-2.1.7L19 20.6l-.7-2.1-2.1-.7 2.1-.7z"></path></svg>AI</span>
                  </div>
                  <svg className="hv-vlines" viewBox="0 0 60 120" preserveAspectRatio="none">
                    <path d="M0 60 C 30 60, 28 14, 60 14"></path>
                    <path d="M0 60 C 30 60, 28 45, 60 45"></path>
                    <path d="M0 60 C 30 60, 28 75, 60 75"></path>
                    <path d="M0 60 C 30 60, 28 106, 60 106"></path>
                  </svg>
                  <ul className="hv-vnodes">
                    <li><span><svg viewBox="0 0 24 24"><path d="M14.5 4H12a3.5 3.5 0 0 0-3.5 3.5V11H6v3.5h2.5V21H12v-6.5h2.8l.6-3.5H12V7.8c0-.6.4-1 1-1h1.5z" fill="currentColor"></path></svg></span><small>Facebook</small></li>
                    <li><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3.5" y="3.5" width="17" height="17" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"></circle></svg></span><small>Instagram</small></li>
                    <li><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5"></path><path d="M14 4c.4 2.6 2.2 4.3 5 4.6"></path></svg></span><small>TikTok</small></li>
                    <li><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="2.5" y="5.5" width="19" height="13" rx="4"></rect><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" stroke="none"></path></svg></span><small>YouTube</small></li>
                  </ul>
                </div>
              </div>
              <div className="hv-ill hv-ill-call">
                <div className="hv-ill-head"><span className="hv-ill-dot"></span>{t.illCall}</div>
                <div className="hv-ill-body hv-call-body">
                  <div className="hv-phone">
                    <i className="hv-ring r1"></i><i className="hv-ring r2"></i><i className="hv-ring r3"></i>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"></path></svg>
                  </div>
                  <div className="hv-wave"><i style={{ "--i": "0" } as CSSProperties}></i><i style={{ "--i": "1" } as CSSProperties}></i><i style={{ "--i": "2" } as CSSProperties}></i><i style={{ "--i": "3" } as CSSProperties}></i><i style={{ "--i": "4" } as CSSProperties}></i><i style={{ "--i": "5" } as CSSProperties}></i><i style={{ "--i": "6" } as CSSProperties}></i><i style={{ "--i": "7" } as CSSProperties}></i><i style={{ "--i": "8" } as CSSProperties}></i></div>
                  <div className="hv-aiagent"><span className="hv-aiav">AI</span><span className="hv-aitimer">00:12</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="hv-float red hv-f2 load" style={{ "--d": "1400ms" } as CSSProperties}><span className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span><div>{t.promoPlatforms}<small>{t.promoList}</small></div></div>
    </div>
  </div>
  <svg className="hero-line" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 90 H 520 L 600 40 H 980 L 1060 90 H 1440"></path>
  </svg>
</section>

<section id="ce-face" className="sec caps">
  <div className="wrap">
    <div className="sec-head reveal">
      <span className="kicker"><i></i>{t.menuPlatform}</span>
      <h2>{t.capTitle}</h2>
      <p className="lead">{t.heroDetail}</p>
      <p className="ill-note"><span className="ill-label">{t.illustration}</span> {t.illNote}</p>
    </div>
    <div className="cap-groups">
    <div className="cap-group">
      <h3 className="cap-group-title reveal"><span>01</span>{t.groupAccount}</h3>
      <div className="cap-rows">
        <article className="cap-row reveal" style={{ "--d": "0ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="9" width="16" height="12" rx="1.5"></rect><path d="M9 21V13h6v8"></path><path d="M2 9h20"></path><path d="M8 9V5.5L12 3l4 2.5V9"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">01</span> {t.bizAccount}</h4>
        <p>{t.bizAccountBody}</p>
      </div>
      <div className="cap-chips"><span className="plan-chip both">{t.bothPlans}</span></div>
    </article>
      </div>
      <div className="caps-grid caps-grid-1">
<article className="cap reveal" style={{ "--d": "0ms", "--loop": "9s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">{t.illustration}</span></span><div className="demo demo-chat">
  <div className="demo-bar"><span className="dot-red"></span><b>{t.agentAi}</b><span className="demo-status">{t.answersFrom}</span></div>
  <div className="chat-body">
    <div className="msg msg-v step" data-s="0"><span className="who">{t.visitor}</span><p>{t.chatQ}</p></div>
    <div className="typing step step-typing" data-s="1"><i></i><i></i><i></i></div>
    <div className="msg msg-a step" data-s="2"><span className="who">{t.agentName}</span><p>{t.chatA}</p></div>
    <div className="msg msg-v step" data-s="3"><span className="who">{t.visitor}</span><p>{t.chatLeave}</p></div>
    <div className="lead-saved step" data-s="4"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><span>{t.leadSaved}</span></div>
  </div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">02</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span>{t.agentSetup}</h3>
      <p>{t.agentSetupBody}</p>
      <div className="cap-chips"><span className="plan-chip both">{t.bothPlans}</span></div>
    </div>
  </div>
</article>
      </div>
    </div>
    <div className="cap-group">
      <h3 className="cap-group-title reveal"><span>02</span>{t.groupCustomers}</h3>
      <div className="caps-grid caps-grid-2">
<article className="cap reveal" style={{ "--d": "90ms", "--loop": "9s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">{t.illustration}</span></span><div className="demo demo-widget">
  <div className="demo-bar browser"><i></i><i></i><i></i><span className="url">{t.businessSite}</span></div>
  <div className="site-mock">
    <div className="site-hero-mock"><i></i><i></i><i></i></div>
    <div className="site-cards"><i></i><i></i><i></i></div>
    <div className="widget-panel step" data-s="2">
      <div className="wp-head"><b><span className="logo-red">Red</span>Line</b><span>{t.agentAi}</span></div>
      <div className="wp-body"><p className="msg-a mini step" data-s="3">{t.widgetHello}</p><p className="msg-v mini step" data-s="4">{t.widgetAsk}</p></div>
    </div>
    <div className="widget-btn step" data-s="1"><span className="pulse"></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path></svg></div>
  </div>
  <div className="widget-tag step" data-s="0"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 4l-4 16"></path></svg><span>{t.scriptCopied}</span></div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">03</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"></rect><path d="M3 8h18"></path><circle cx="17" cy="17" r="3.2" fill="#fff"></circle></svg></span>{t.siteChat}</h3>
      <p>{t.siteChatBody}</p>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </div>
  </div>
</article>
<article className="cap reveal" style={{ "--d": "90ms", "--loop": "8s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">{t.illustration}</span></span><div className="demo demo-cal">
  <div className="demo-bar"><span className="dot-red"></span><b>{t.appointments}</b><span className="demo-status">{t.thisWeek}</span></div>
  <div className="cal">
    <div className="cal-days"><span></span><span>{t.dayMon}</span><span>{t.dayTue}</span><span>{t.dayWed}</span><span>{t.dayThu}</span><span>{t.dayFri}</span></div>
    <div className="cal-grid">
      <span className="cal-t">09:00</span><i></i><i></i><i></i><i></i><i></i>
      <span className="cal-t">10:00</span><i></i><i className="busy"></i><i></i><i></i><i></i>
      <span className="cal-t">11:00</span><i></i><i></i><i className="slot-new step" data-s="1"><b>{t.newBooking}</b></i><i></i><i></i>
      <span className="cal-t">12:00</span><i className="busy"></i><i></i><i></i><i></i><i></i>
      <span className="cal-t">13:00</span><i></i><i></i><i></i><i className="busy"></i><i></i>
    </div>
    <div className="cal-toast step" data-s="2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><span>{t.slotOnce}</span></div>
  </div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">04</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path><path d="m9 15 2 2 4-4"></path></svg></span>{t.calendarTitle}</h3>
      <p>{t.calendarBody}</p>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </div>
  </div>
</article>
      </div>
      <div className="cap-rows">
        <article className="cap-row reveal" style={{ "--d": "40ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"></circle><path d="M3 20a6 6 0 0 1 12 0"></path><path d="M16 11h6M19 8v6"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">05</span> {t.leadCapture}</h4>
        <p>{t.leadCaptureBody}</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </article>
        <article className="cap-row reveal" style={{ "--d": "80ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M16 4.8a3.2 3.2 0 0 1 0 6.2"></path><path d="M17.6 14.2A6.5 6.5 0 0 1 22 20"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">06</span> {t.customerList}</h4>
        <p>{t.customerListBody}</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </article>
        <article className="cap-row reveal" style={{ "--d": "120ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 18H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v2"></path><path d="M10 21l2.5-2.2H18a3 3 0 0 0 3-3v-5a3 3 0 0 0-3-3H10a3 3 0 0 0-3 3v7.5z"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">07</span> {t.statChats}</h4>
        <p>{t.conversationBody}</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </article>
      </div>
    </div>
    <div className="cap-group">
      <h3 className="cap-group-title reveal"><span>03</span>{t.groupContent}</h3>
      <div className="caps-grid">
<article className="cap reveal" style={{ "--d": "270ms", "--loop": "9s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">{t.illustration}</span></span><div className="demo demo-studio">
  <div className="demo-bar"><span className="dot-red"></span><b>AI Studio</b><span className="demo-status">{t.klingKey}</span></div>
  <div className="studio-modes step" data-s="0"><span className="on">Text → video</span><span>{t.imageToVideo}</span></div>
  <div className="studio-prompt step" data-s="1"><span className="type-caret"></span><p className="type-line">{t.promptHint}</p></div>
  <div className="studio-stage">
    <div className="studio-frame step" data-s="2">
      <div className="studio-scan"></div>
      <div className="studio-play"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"></path></svg></div>
      <div className="studio-progress"><i></i></div>
    </div>
    <div className="studio-side">
      <div className="stub step" data-s="3"><b>AI Images</b><span className="badge-soon">{t.soon}</span></div>
      <div className="stub step" data-s="4"><b>AI Content</b><span className="badge-soon">{t.soon}</span></div>
    </div>
  </div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">08</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="2"></rect><path d="M3 8l2-4 16 0-2 4M8 4.2 6.2 8M13 4 11 8M18 4l-2 4"></path><path d="m10.5 11.5 4 2.5-4 2.5z"></path></svg></span>{t.studioTitle}</h3>
      <p>{t.studioBody}</p>
      <div className="cap-chips"><span className="plan-chip both">{t.bothPlans}</span></div>
    </div>
  </div>
</article>
<article className="cap reveal" style={{ "--d": "180ms", "--loop": "10s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">{t.illustration}</span></span><div className="demo demo-mkt">
  <div className="demo-bar"><span className="dot-red"></span><b>{t.marketing}</b><span className="demo-status">{t.briefToDrafts}</span></div>
  <div className="mkt-brief step" data-s="0"><span>{t.brief}</span><p className="type-line">{t.briefLine}</p></div>
  <div className="mkt-arrow step" data-s="1"><i></i></div>
  <div className="mkt-drafts">
    <div className="draft step" data-s="2"><span className="draft-p">Facebook</span><span className="draft-lines"><i></i><i></i></span><span className="draft-st">{t.awaiting}</span></div><div className="draft step" data-s="3"><span className="draft-p">Instagram</span><span className="draft-lines"><i></i><i></i></span><span className="draft-st">{t.awaiting}</span></div><div className="draft step" data-s="4"><span className="draft-p">TikTok</span><span className="draft-lines"><i></i><i></i></span><span className="draft-st">{t.awaiting}</span></div><div className="draft step" data-s="5"><span className="draft-p">YouTube</span><span className="draft-lines"><i></i><i></i></span><span className="draft-st">{t.awaiting}</span></div><div className="draft step" data-s="6"><span className="draft-p">Google Ads</span><span className="draft-lines"><i></i><i></i></span><span className="draft-st">{t.awaiting}</span></div>
  </div>
  <div className="mkt-approve step" data-s="7"><span className="ap ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg> {t.approve}</span><span className="ap">{t.requestChanges}</span><span className="ap">{t.reject}</span></div>
  <div className="mkt-note step" data-s="8"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><span>{t.nothingPublishes}</span></div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">09</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span>{t.marketingTitle}</h3>
      <p>{t.marketingBody}</p>
      <div className="cap-chips"><span className="plan-chip both">{t.bothPlans}</span></div>
    </div>
  </div>
</article>
<article className="cap reveal" style={{ "--d": "0ms", "--loop": "8s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">{t.illustration}</span></span><div className="demo demo-an">
  <div className="demo-bar"><span className="dot-red"></span><b>{t.analytics}</b><span className="demo-status">{t.allPlatforms}</span></div>
  <div className="an-kpis">
    <span className="kpi step" data-s="0">{t.impressions}</span><span className="kpi step" data-s="1">{t.clicks}</span><span className="kpi step" data-s="2">CTR</span><span className="kpi step" data-s="3">{t.costs}</span><span className="kpi step" data-s="4">{t.conversions}</span>
  </div>
  <div className="an-charts">
    <div className="an-line">
      <svg viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true">
        <g className="grid"><line x1="0" y1="30" x2="300" y2="30"></line><line x1="0" y1="60" x2="300" y2="60"></line><line x1="0" y1="90" x2="300" y2="90"></line></g>
        <path className="draw-line" d="M0 95 C 30 90, 45 60, 75 66 S 120 80, 150 50 S 200 30, 225 40 S 270 20, 300 14"></path>
        <path className="draw-area" d="M0 95 C 30 90, 45 60, 75 66 S 120 80, 150 50 S 200 30, 225 40 S 270 20, 300 14 L300 120 L0 120z"></path>
      </svg>
      <span className="an-cap">{t.perfOverTime}</span>
    </div>
    <div className="an-bars">
      <div className="bars"><i style={{ "--h": "62%" } as CSSProperties} data-s="0"></i><i style={{ "--h": "84%" } as CSSProperties} data-s="1"></i><i style={{ "--h": "45%" } as CSSProperties} data-s="2"></i><i style={{ "--h": "70%" } as CSSProperties} data-s="3"></i><i style={{ "--h": "55%" } as CSSProperties} data-s="4"></i></div>
      <div className="bars-x"><span>FB</span><span>IG</span><span>TT</span><span>YT</span><span>Ads</span></div>
      <span className="an-cap">{t.platformCompare}</span>
    </div>
  </div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">10</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg></span>{t.analysisTitle}</h3>
      <p>{t.analysisBody}</p>
      <div className="cap-chips"><span className="plan-chip both">{t.bothPlans}</span></div>
    </div>
  </div>
</article>
      </div>
      <div className="cap-rows">
        <article className="cap-row reveal" style={{ "--d": "40ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="6" r="2.4"></circle><path d="M5 21v-1.5A5 5 0 0 1 10 14.6"></path><path d="M12 11.5V21"></path><path d="M12 14.5h5.5l1.5 2.2"></path><path d="M16.2 11.8 12 14.5"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">11</span> {t.presenter}</h4>
        <p>{t.presenterBody}</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </article>
        <article className="cap-row reveal" style={{ "--d": "80ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"></path><path d="M5 11a7 7 0 0 0 14 0"></path><path d="M12 18v3"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">12</span> Voice-over</h4>
        <p>{t.voiceoverBody}</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </article>
        <article className="cap-row reveal" style={{ "--d": "120ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="M7 15h4M13 15h4M7 11h10"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">13</span> {t.captions}</h4>
        <p>{t.captionsBody}</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </article>
      </div>
    </div>
    <div className="cap-group">
      <h3 className="cap-group-title reveal"><span>04</span>{t.groupChannels}</h3>
      <div className="cap-rows">
        <article className="cap-row reveal" style={{ "--d": "0ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18"></path><path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">14</span> {t.siteOrders}</h4>
        <p>{t.siteOrdersBody}</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </article>
        <article className="cap-row reveal" style={{ "--d": "40ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="6" cy="12" r="2.2"></circle><circle cx="18" cy="6.5" r="2.2"></circle><circle cx="18" cy="17.5" r="2.2"></circle><path d="M8 11.2 16 7.4M8 12.8 16 16.6"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">15</span> {t.socialConnect}</h4>
        <p>{t.socialConnectBody}</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </article>
      </div>
      <div className="caps-grid caps-grid-2">
<article className="cap reveal" style={{ "--d": "270ms", "--loop": "9s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">{t.illustration}</span></span><div className="demo demo-soon demo-phone">
  <div className="demo-bar"><span className="dot-red"></span><b>AI Phone Agent</b></div>
  <div className="soon-body">
    <div className="call-mock">
      <span className="call-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"></path></svg><i className="ring r1"></i><i className="ring r2"></i><i className="ring r3"></i></span>
      <div className="wave"><i style={{ "--i": "0" } as CSSProperties}></i><i style={{ "--i": "1" } as CSSProperties}></i><i style={{ "--i": "2" } as CSSProperties}></i><i style={{ "--i": "3" } as CSSProperties}></i><i style={{ "--i": "4" } as CSSProperties}></i><i style={{ "--i": "5" } as CSSProperties}></i><i style={{ "--i": "6" } as CSSProperties}></i><i style={{ "--i": "7" } as CSSProperties}></i><i style={{ "--i": "8" } as CSSProperties}></i><i style={{ "--i": "9" } as CSSProperties}></i><i style={{ "--i": "10" } as CSSProperties}></i><i style={{ "--i": "11" } as CSSProperties}></i><i style={{ "--i": "12" } as CSSProperties}></i><i style={{ "--i": "13" } as CSSProperties}></i><i style={{ "--i": "14" } as CSSProperties}></i><i style={{ "--i": "15" } as CSSProperties}></i><i style={{ "--i": "16" } as CSSProperties}></i><i style={{ "--i": "17" } as CSSProperties}></i><i style={{ "--i": "18" } as CSSProperties}></i><i style={{ "--i": "19" } as CSSProperties}></i><i style={{ "--i": "20" } as CSSProperties}></i><i style={{ "--i": "21" } as CSSProperties}></i></div>
    </div>
    <ul className="soon-list">
      <li className="step" data-s="0">{t.callHistory}</li><li className="step" data-s="1">AI Voice Agent</li><li className="step" data-s="2">{t.phoneNumbers}</li><li className="step" data-s="3">{t.callRouting}</li><li className="step" data-s="4">{t.openingHours}</li>
    </ul>
  </div>
  <p className="soon-foot">{t.phoneFoot}</p>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">16</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"></path></svg></span>{t.voiceCalls}</h3>
      <p>{t.voiceCallsBody}</p>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </div>
  </div>
</article>
<article className="cap reveal" style={{ "--d": "180ms", "--loop": "9s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">{t.illustration}</span></span><div className="demo demo-soon demo-wa">
  <div className="demo-bar"><span className="dot-red"></span><b>WhatsApp Business</b></div>
  <div className="soon-body">
    <div className="phone-mock">
      <div className="phone-top"><span className="av"></span><b>WhatsApp Business</b></div>
      <div className="phone-chat">
        <p className="bubble in step" data-s="1">{t.waBook}</p>
        <p className="bubble out step" data-s="2">{t.waWhich}</p>
        <p className="bubble in step" data-s="3">{t.waConfirm}</p>
      </div>
    </div>
    <ul className="soon-list">
      <li className="step" data-s="0">{t.statChats}</li><li className="step" data-s="1">{t.contacts}</li><li className="step" data-s="2">{t.autoMessages}</li><li className="step" data-s="3">{t.templates}</li><li className="step" data-s="4">{t.campaigns}</li>
    </ul>
  </div>
  <p className="soon-foot">{t.waFoot}</p>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">17</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20l1.1-4.3A8.5 8.5 0 1 1 20.5 11.5z"></path><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8a5 5 0 0 1-2.3-2.3l.8-1-1-2z"></path></svg></span>{t.waTitle}</h3>
      <p>{t.waBody}</p>
      <div className="cap-chips"><span className="plan-chip prem">{t.premiumChip}</span></div>
    </div>
  </div>
</article>
      </div>
    </div>
    </div>
  </div>
</section>

<section id="cum" className="sec how">
  <div className="wrap">
    <div className="sec-head reveal">
      <span className="kicker"><i></i>{t.menuHow}</span>
      <h2>{t.howTitle}</h2>
    </div>
    <ol className="steps steps-guide">
      <span className="steps-progress" aria-hidden="true"></span>
      <li className="reveal" style={{ "--d": "0ms" } as CSSProperties}><span className="n">01</span><h3>{t.step1}</h3></li>
      <li className="reveal" style={{ "--d": "70ms" } as CSSProperties}><span className="n">02</span><h3>{t.step2}</h3></li>
      <li className="reveal" style={{ "--d": "140ms" } as CSSProperties}><span className="n">03</span><h3>{t.step3}</h3></li>
      <li className="reveal" style={{ "--d": "210ms" } as CSSProperties}><span className="n">04</span><h3>{t.step4}</h3></li>
      <li className="reveal" style={{ "--d": "280ms" } as CSSProperties}><span className="n">05</span><h3>{t.step5}</h3></li>
      <li className="reveal" style={{ "--d": "350ms" } as CSSProperties}><span className="n">06</span><h3>{t.step6}</h3></li>
      <li className="reveal" style={{ "--d": "420ms" } as CSSProperties}><span className="n">07</span><h3>{t.analysisTitle}</h3></li>
      <li className="reveal" style={{ "--d": "490ms" } as CSSProperties}><span className="n">08</span><h3>{t.step8}</h3></li>
    </ol>
  </div>
</section>

<section id="preturi" className="pricing sec">
  <div className="wrap">
    <div className="sec-head reveal">
      <span className="kicker"><i></i>{t.menuPricing}</span>
      <h2>{t.priceTitle}</h2>
      <p className="lead">{t.priceLead}</p>
    </div>
    <div className="price-grid">
      <article className="price-card reveal" style={{ "--d": "80ms" } as CSSProperties}>
        <p className="plan-name">RedLine Business Store</p>
        <PlanPrice price={prices.store} period={t.perMonth} />
        <p className="plan-blurb">{t.storeBlurb}</p>
                                <ul className="plan-lines">
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="9" width="16" height="12" rx="1.5"></rect><path d="M9 21V13h6v8"></path><path d="M2 9h20"></path><path d="M8 9V5.5L12 3l4 2.5V9"></path></svg></span><span>{t.bizAccount}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span><span>{t.agentAi}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span><span>{t.marketingTitle}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg></span><span>{t.analysisTitle}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"></rect><path d="m10 12 5 3-5 3z"></path><path d="M7 7 9 4h6l2 3"></path></svg></span><span>{t.studioTitle}</span></li>
        </ul>
        <p className="pf-spec card-spec">{t.klingSpec}</p>
        <div className="price-cta"><Link className="btn btn-outline btn-block" href="/signup">{t.chooseStore}</Link></div>
      </article>
      <article className="price-card price-card-prem reveal" style={{ "--d": "200ms" } as CSSProperties}>
        <span className="ribbon">{t.forServices}</span>
        <p className="plan-name">RedLine {t.premiumChip}</p>
        <PlanPrice price={prices.premium} period={t.perMonth} />
        <p className="plan-blurb">{t.servicesBlurb}</p>
                                <ul className="plan-lines">
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="9" width="16" height="12" rx="1.5"></rect><path d="M9 21V13h6v8"></path><path d="M2 9h20"></path><path d="M8 9V5.5L12 3l4 2.5V9"></path></svg></span><span>{t.bizAccount}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span><span>{t.agentSetup}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path></svg></span><span>{t.siteChatShort}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.2"></circle><path d="M3 20a6 6 0 0 1 12 0"></path><path d="M16 11h6M19 8v6"></path></svg></span><span>{t.leadCapture}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.2"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M16 4.8a3.2 3.2 0 0 1 0 6.2"></path><path d="M17.6 14.2A6.5 6.5 0 0 1 22 20"></path></svg></span><span>{t.customerList}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M8 18H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v2"></path><path d="M10 21l2.5-2.2H18a3 3 0 0 0 3-3v-5a3 3 0 0 0-3-3H10a3 3 0 0 0-3 3v7.5z"></path></svg></span><span>{t.statChats}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"></rect><path d="m10 12 5 3-5 3z"></path><path d="M7 7 9 4h6l2 3"></path></svg></span><span>{t.studioTitle}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span><span>{t.marketingTitle}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg></span><span>{t.analysisTitle}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18"></path><path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path></svg></span><span>{t.siteOrders}</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path><path d="m9 15 2 2 4-4"></path></svg></span><span>{t.bookViaSite}</span></li>
          <li className="soon-line"><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"></path></svg></span><span>{t.aiCallsSoon}</span></li>
          <li className="soon-line"><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M20.4 11.6A8.4 8.4 0 0 1 7.9 18.9L3.6 20l1.1-4.2A8.4 8.4 0 1 1 20.4 11.6z"></path><path d="M8.6 9.2c.2-.5.4-.5.7-.5h.6c.2 0 .4 0 .5.4l.6 1.5c.1.2 0 .4-.2.6l-.4.4a5.8 5.8 0 0 0 2.5 2.5l.4-.4c.2-.2.4-.3.6-.2l1.5.6c.4.1.4.3.4.5v.6c0 .3 0 .5-.5.7A6 6 0 0 1 8.6 9.2z"></path></svg></span><span>{t.waSoon}</span></li>
          <li className="soon-line"><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="6" r="2.4"></circle><path d="M5 21v-1.5A5 5 0 0 1 10 14.6"></path><path d="M12 11.5V21"></path><path d="M12 14.5h5.5l1.5 2.2"></path><path d="M16.2 11.8 12 14.5"></path></svg></span><span>{t.extrasSoon}</span></li>
        </ul>
        <p className="pf-spec card-spec">{t.klingSpec}</p>
        <p className="card-foot"><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 5 6.2v5.3c0 4.3 2.9 7.4 7 8.8 4.1-1.4 7-4.5 7-8.8V6.2z"></path><path d="m8.8 12.2 2.2 2.2 4.4-4.6"></path></svg></span><span>{t.freeCancel}</span></p>
        <div className="price-cta"><Link className="btn btn-red btn-block" href="/signup">{t.choosePremium}</Link></div>
      </article>
    </div>
    <p className="price-note reveal">{t.priceNote}</p>
  </div>
</section>
<section id="planuri" className="plans sec">
  <div className="wrap">
    <div className="sec-head reveal">
      <span className="kicker"><i></i>{t.planDetailKicker}</span>
      <h2>{t.planDetailTitle}</h2>
      <p className="lead">{t.planDetailLead}</p>
    </div>

    <div className="plan-detail">
      <div className="plan-col">
        <div className="plan-col-head reveal">
          <p className="plan-name">RedLine Business Store</p>
          <PlanPrice price={prices.store} period={t.perMonth} small />
          <p className="plan-blurb">{t.storeModules}</p>
        </div>
        <div className="mod-list"><article className="mod-card reveal" style={{ "--d": "0ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"></rect><rect x="14" y="3" width="7" height="5" rx="1.5"></rect><rect x="14" y="12" width="7" height="9" rx="1.5"></rect><rect x="3" y="16" width="7" height="5" rx="1.5"></rect></svg></span><h4>{t.overview}</h4></div>
      <p>{t.overviewBody}</p>
    </article><article className="mod-card reveal" style={{ "--d": "70ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span><h4>{t.audServices} <em>{t.agentParen}</em></h4></div>
      <p>{t.servicesModuleBody}</p>
    </article><article className="mod-card reveal" style={{ "--d": "140ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span><h4>{t.marketing}</h4></div>
      <p>{t.marketingModuleBody}</p>
    </article><article className="mod-card reveal" style={{ "--d": "210ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg></span><h4>{t.analytics}</h4></div>
      <p>{t.analyticsModuleBody}</p>
    </article><article className="mod-card reveal" style={{ "--d": "280ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="2"></rect><path d="M3 8l2-4 16 0-2 4M8 4.2 6.2 8M13 4 11 8M18 4l-2 4"></path><path d="m10.5 11.5 4 2.5-4 2.5z"></path></svg></span><h4>AI Studio</h4></div>
      <p>{t.studioModuleBody}</p>
    </article></div>
        <div className="not-incl reveal">
          <p className="not-incl-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg> {t.notIncludedTitle}</p>
          <ul>
            <li>{t.notCustomers}</li>
            <li>{t.notWidget}</li>
            <li>{t.notOwnerTools}</li>
            <li>{t.notChannels}</li>
          </ul>
        </div>
      </div>
      <div className="plan-col plan-col-prem">
        <div className="plan-col-head reveal">
          <p className="plan-name">RedLine {t.premiumChip}</p>
          <PlanPrice price={prices.premium} period={t.perMonth} small />
          <p className="plan-blurb">{t.premiumModules}</p>
        </div>
        <p className="incl-all reveal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg> {t.includesStore}</p>
        <div className="trial-note reveal detail">
          <div className="trial-head"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><b>{t.trialTitle}</b></div>
          <p>{t.trialBody}</p>
          <span className="trial-pay">{t.paySoon}</span>
        </div>
        <div className="mod-list"><article className="mod-card reveal" style={{ "--d": "0ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M16 4.5a3.5 3.5 0 0 1 0 7M17.5 14a6.5 6.5 0 0 1 4 6"></path></svg></span><h4>{t.customers}</h4></div>
      <p>{t.customersBody}</p>
    </article><article className="mod-card reveal" style={{ "--d": "70ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path></svg></span><h4>{t.statChats}</h4></div>
      <p>{t.eachConversation}</p>
    </article><article className="mod-card reveal" style={{ "--d": "140ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path><path d="m9 15 2 2 4-4"></path></svg></span><h4>{t.appointments}</h4></div>
      <p>{t.appointmentsBody}</p>
    </article><article className="mod-card reveal" style={{ "--d": "210ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 4l-4 16"></path></svg></span><h4>Website Connect</h4></div>
      <p>{t.widgetBody}</p>
    </article><article className="mod-card reveal" style={{ "--d": "280ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20l1.1-4.3A8.5 8.5 0 1 1 20.5 11.5z"></path><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8a5 5 0 0 1-2.3-2.3l.8-1-1-2z"></path></svg></span><h4>WhatsApp Business</h4><span className="badge-soon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><span>{t.soon}</span></span></div>
      <p>{t.waModuleBody}</p>
    </article><article className="mod-card reveal" style={{ "--d": "350ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"></path></svg></span><h4>AI Phone Agent</h4><span className="badge-soon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><span>{t.soon}</span></span></div>
      <p>{t.phoneModuleBody}</p>
    </article></div>
      </div>
    </div>

    <div className="compare reveal">
      <div className="sec-head small">
        <span className="kicker"><i></i>{t.comparison}</span>
        <h3>{t.comparisonTitle}</h3>
      </div>
      <div className="table-scroll">
        <table className="cmp">
          <thead>
            <tr>
              <th scope="col">{t.colModule}</th>
              <th scope="col">{t.colDoes}</th>
              <th scope="col" className="row-plan"><span className="th-plan">RedLine Business Store</span><span className="th-price">{t.price99}</span></th>
              <th scope="col" className="row-plan th-prem"><span className="th-plan">RedLine {t.premiumChip}</span><span className="th-price">{t.price199}</span></th>
            </tr>
          </thead>
          <tbody>
            <tr className="reveal" style={{ "--d": "0ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"></rect><rect x="14" y="3" width="7" height="5" rx="1.5"></rect><rect x="14" y="12" width="7" height="9" rx="1.5"></rect><rect x="3" y="16" width="7" height="5" rx="1.5"></rect></svg></span><span>{t.overview}</span></th>
        <td className="row-desc">{t.overviewBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "50ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span><span>{t.audServices} <em>{t.agentParen}</em></span></th>
        <td className="row-desc">{t.servicesModuleBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "100ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span><span>{t.marketing}</span></th>
        <td className="row-desc">{t.marketingModuleBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "150ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg></span><span>{t.analytics}</span></th>
        <td className="row-desc">{t.analyticsModuleBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "200ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="2"></rect><path d="M3 8l2-4 16 0-2 4M8 4.2 6.2 8M13 4 11 8M18 4l-2 4"></path><path d="m10.5 11.5 4 2.5-4 2.5z"></path></svg></span><span>AI Studio</span></th>
        <td className="row-desc">{t.studioModuleBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "250ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M16 4.5a3.5 3.5 0 0 1 0 7M17.5 14a6.5 6.5 0 0 1 4 6"></path></svg></span><span>{t.customers}</span></th>
        <td className="row-desc">{t.customersBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-no" aria-label={t.notIncluded}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>{t.notIncluded}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "300ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path></svg></span><span>{t.statChats}</span></th>
        <td className="row-desc">{t.eachConversation}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-no" aria-label={t.notIncluded}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>{t.notIncluded}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "350ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path><path d="m9 15 2 2 4-4"></path></svg></span><span>{t.appointments}</span></th>
        <td className="row-desc">{t.appointmentsBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-no" aria-label={t.notIncluded}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>{t.notIncluded}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "400ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 4l-4 16"></path></svg></span><span>Website Connect</span></th>
        <td className="row-desc">{t.widgetBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-no" aria-label={t.notIncluded}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>{t.notIncluded}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "450ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20l1.1-4.3A8.5 8.5 0 1 1 20.5 11.5z"></path><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8a5 5 0 0 1-2.3-2.3l.8-1-1-2z"></path></svg></span><span>WhatsApp Business</span></th>
        <td className="row-desc">{t.waModuleBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-no" aria-label={t.notIncluded}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>{t.notIncluded}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span><span className="badge-soon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><span>{t.soon}</span></span></td>
      </tr><tr className="reveal" style={{ "--d": "500ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"></path></svg></span><span>AI Phone Agent</span></th>
        <td className="row-desc">{t.phoneModuleBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-no" aria-label={t.notIncluded}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>{t.notIncluded}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span><span className="badge-soon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><span>{t.soon}</span></span></td>
      </tr>
            
      <tr className="reveal extra">
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span><span>{t.ownerChatRow}</span></th>
        <td className="row-desc">{t.ownerChatBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-no" aria-label={t.notIncluded}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>{t.notIncluded}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
      </tr>
      <tr className="reveal extra">
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"></rect><path d="M3 8h18"></path><circle cx="17" cy="17" r="3.2" fill="#fff"></circle></svg></span><span>{t.publicWidget}</span></th>
        <td className="row-desc">{t.publicWidgetBody}</td>
        <td className="row-plan"><span className="cmp-m-label">{t.store99}</span><span className="cell-no" aria-label={t.notIncluded}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>{t.notIncluded}</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">{t.prem199}</span><span className="cell-yes" aria-label={t.included}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>{t.included}</b></span></td>
      </tr>
          </tbody>
        </table>
      </div>
      <p className="compare-note">{t.compareNote}</p>
    </div>
  </div>
</section>

<section className="cta-band">
  <svg className="line" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 220 C 300 120, 600 320, 900 180 S 1300 60, 1480 140"></path></svg>
  <div className="wrap">
    <div className="reveal"><h2>{t.ctaTitle}</h2><p>{t.ctaBody}</p></div>
    <div className="reveal" style={{ "--d": "150ms", display: "flex", gap: "12px", flexWrap: "wrap" } as CSSProperties}><Link className="btn btn-red btn-lg" href="/signup">{dict.nav.signup} <span className="arr"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></span></Link><a className="btn btn-white btn-lg" href="#preturi">{t.seePlans}</a></div>
  </div>
</section>
</main>
<footer className="site-footer">
  <div className="wrap footer-inner">
    <div className="footer-brand reveal">
      <Link className="logo logo-lg" href="/" aria-label={dict.brand}><span className="logo-red">Red</span><span className="logo-ink">Line</span></Link>
      <p>{dict.tagline}</p>
    </div>
    <nav className="footer-nav reveal" aria-label={t.footerNavLabel}>
      <a href="#ce-face">{t.menuPlatform}</a>
      <a href="#cum">{t.menuHow}</a>
      <a href="#preturi">{t.menuPricing}</a>
      <a href="#planuri">{t.menuPlans}</a>
      <Link href="/login">{dict.nav.login}</Link>
      <Link href="/signup">{dict.nav.signup}</Link>
    </nav>
    <div className="footer-plans reveal">
      <p><b>RedLine Business Store</b> {t.footer99}</p>
      <p><b>RedLine {t.premiumChip}</b> {t.footer199}</p>
    </div>
  </div>
  <div className="wrap footer-bottom"><p>© 2026 REDLINE</p></div>
</footer>


<div className="demo-lightbox" id="demo-lightbox" role="dialog" aria-modal="true" aria-label={t.demoLabel} hidden>
  <div className="demo-lightbox-backdrop" data-demo-close></div>
  <div className="demo-lightbox-panel">
    <button type="button" className="demo-lightbox-close" data-demo-close aria-label={t.closeDemo}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg>
    </button>
    {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static webp, shown only inside the demo lightbox */}
    <img src="/dashboard-main.webp" width="1440" height="900" alt={t.demoAlt} decoding="async" />
  </div>
</div>
    </div>
  );
}

function PlanPrice({ price, period, small }: { price: HomepagePrice; period: string; small?: boolean }) {
  return (
    <p className={small ? "plan-price small" : "plan-price"}>
      <span className="price-main">{price.main}</span>
      <span className="price-aside">
        {price.original ? <small className="price-original">{price.original}</small> : null}
        {price.premium ? <em className="price-premium">Premium</em> : null}
        <small className="price-period">{period}</small>
      </span>
    </p>
  );
}
