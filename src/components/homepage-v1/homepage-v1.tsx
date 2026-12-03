import type { CSSProperties } from "react";
import Link from "next/link";
import { LocaleSwitch } from "@/components/locale-switch";
import type { Locale } from "@/i18n";
import type { ro } from "@/i18n/ro";
import { HomepageV1Motion } from "./homepage-v1-motion";

type Dict = typeof ro;

export function HomepageV1({ dict, locale, loggedIn }: { dict: Dict; locale: Locale; loggedIn: boolean }) {
  return (
    <div className="rl-v1">
      <HomepageV1Motion />
<div className="scroll-progress" aria-hidden="true"><span></span></div>
<header className="site-header load" style={{ "--d": "0ms" } as CSSProperties}>
  <div className="wrap header-inner">
    <Link className="logo" href="/" aria-label="RedLine"><span className="logo-red">Red</span><span className="logo-ink">Line</span></Link>
    <nav className="nav" aria-label="Navigare principală">
      <a href="#ce-face">Ce face platforma</a>
      <a href="#cum">Cum funcționează</a>
      <a href="#preturi">Prețuri</a>
      <a href="#planuri">Comparație planuri</a>
    </nav>
    <div className="header-cta">
      <div className="rl-locale"><LocaleSwitch locale={locale} label={dict.localeLabel} /></div>
      {loggedIn ? (
        <Link className="btn btn-dark" href="/dashboard">{dict.nav.dashboard}</Link>
      ) : (
        <>
          <Link className="btn btn-ghost" href="/login">Intră în cont</Link>
          <Link className="btn btn-dark" href="/signup">Creează cont</Link>
        </>
      )}
    </div>
  </div>
</header>
<main>
<section className="hero">
  <div className="v1-grid-bg" aria-hidden="true"></div>
  <div className="wrap hero-grid">
    <div className="hero-copy">
      <span className="hero-rule"></span>
      <p className="eyebrow load" style={{ "--d": "250ms", marginTop: "22px" } as CSSProperties}>Ce este RedLine</p>
      <h1>
        <span className="ln" style={{ "--i": "0" } as CSSProperties}><span>Platformă de</span></span>
        <span className="ln" style={{ "--i": "1" } as CSSProperties}><span>marketing <span className="accent">AI</span></span></span>
        <span className="ln" style={{ "--i": "2" } as CSSProperties}><span>pentru toate afacerile.</span></span>
      </h1>
      <div className="hero-audience load" style={{ "--d": "700ms" } as CSSProperties}>
        <p className="hero-audience-label">Pentru:</p>
        <ul className="hero-audience-grid">
          <li className="load" style={{ "--d": "760ms" } as CSSProperties}><span className="hero-audience-k">Frumusețe și sănătate</span><span className="hero-audience-v">saloane, frizerii, clinici, cabinete, terapeuți, academii de fitness</span></li>
          <li className="load" style={{ "--d": "820ms" } as CSSProperties}><span className="hero-audience-k">Restaurante și cazare</span><span className="hero-audience-v">restaurante, pensiuni</span></li>
          <li className="load" style={{ "--d": "880ms" } as CSSProperties}><span className="hero-audience-k">Educație</span><span className="hero-audience-v">școli private</span></li>
          <li className="load" style={{ "--d": "940ms" } as CSSProperties}><span className="hero-audience-k">Servicii</span><span className="hero-audience-v">ateliere, servicii locale, imobiliare, avocați, contabili</span></li>
          <li className="load" style={{ "--d": "1000ms" } as CSSProperties}><span className="hero-audience-k">Comerț online</span><span className="hero-audience-v">magazine online, influenceri</span></li>
        </ul>
      </div>
      <p className="det load" style={{ "--d": "820ms" } as CSSProperties}>Agentul preia chatul și programările fără suprapuneri, iar promovarea acoperă Facebook, Instagram, TikTok, YouTube și Google Ads — de la £99/lună.</p>
      <div className="hero-cta load" style={{ "--d": "950ms" } as CSSProperties}>
        <Link className="btn btn-red btn-lg" href="/signup">Creează cont <span className="arr"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></span></Link>
        <button type="button" className="btn btn-outline btn-lg" data-demo-open aria-haspopup="dialog" aria-controls="demo-lightbox">Încearcă demo</button>
      </div>
      <div className="hero-meta load" style={{ "--d": "1100ms" } as CSSProperties}>
        <div><b>2 planuri</b><span>Business Store · Premium Services</span></div>
        <div><b>£99</b><span>/ lună · pentru produse</span></div>
        <div><b>£199</b><span>/ lună · pentru servicii</span></div>
      </div>
    </div>

    <div className="hero-visual cap hv-cycle" style={{ "--loop": "10s" } as CSSProperties} aria-label="Ilustrație a panoului RedLine">
      <div className="hv-frame">
        <div className="hv-top"><i></i><i></i><i></i><span>Panou RedLine · ilustrație</span></div>
        <div className="hv-body">
          <div className="hv-side"><i></i><i></i><i></i><i></i><i></i><i></i></div>
          <div className="hv-main">
            <div className="hv-row">
              <div className="hv-stat"><span>Clienți noi</span><i></i></div>
              <div className="hv-stat"><span>Programări azi</span><i></i></div>
              <div className="hv-stat"><span>Conversații</span><i></i></div>
            </div>
            <div className="hv-illus" aria-hidden="true">
              <div className="hv-ill hv-ill-video">
                <div className="hv-ill-head"><span className="hv-ill-dot"></span>Video AI → rețele</div>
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
                <div className="hv-ill-head"><span className="hv-ill-dot"></span>Apel preluat de AI</div>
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
      <div className="hv-float red hv-f2 load" style={{ "--d": "1400ms" } as CSSProperties}><span className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span><div>5 platforme de promovare<small>Facebook · Instagram · TikTok · YouTube · Google Ads</small></div></div>
    </div>
  </div>
  <svg className="hero-line" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 90 H 520 L 600 40 H 980 L 1060 90 H 1440"></path>
  </svg>
</section>

<section id="ce-face" className="sec caps">
  <div className="wrap">
    <div className="sec-head reveal">
      <span className="kicker"><i></i>Ce face platforma</span>
      <h2>Ce face platforma, arătat pas cu pas</h2>
      <p className="lead">Agentul preia chatul și programările fără suprapuneri, iar promovarea acoperă Facebook, Instagram, TikTok, YouTube și Google Ads — de la £99/lună.</p>
      <p className="ill-note"><span className="ill-label">Ilustrație</span> Animațiile de mai jos ilustrează funcțiile. Nu sunt date reale ale unor clienți.</p>
    </div>
    <div className="cap-groups">
    <div className="cap-group">
      <h3 className="cap-group-title reveal"><span>01</span>Cont și agent</h3>
      <div className="cap-rows">
        <article className="cap-row reveal" style={{ "--d": "0ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="9" width="16" height="12" rx="1.5"></rect><path d="M9 21V13h6v8"></path><path d="M2 9h20"></path><path d="M8 9V5.5L12 3l4 2.5V9"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">01</span> Cont business</h4>
        <p>Contul afacerii în panou, cu datele și accesul echipei.</p>
      </div>
      <div className="cap-chips"><span className="plan-chip both">Ambele planuri</span></div>
    </article>
      </div>
      <div className="caps-grid caps-grid-1">
<article className="cap reveal" style={{ "--d": "0ms", "--loop": "9s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">Ilustrație</span></span><div className="demo demo-chat">
  <div className="demo-bar"><span className="dot-red"></span><b>Agent AI</b><span className="demo-status">răspunde din datele afacerii</span></div>
  <div className="chat-body">
    <div className="msg msg-v step" data-s="0"><span className="who">Vizitator</span><p>Bună! Ce servicii aveți și cât costă?</p></div>
    <div className="typing step step-typing" data-s="1"><i></i><i></i><i></i></div>
    <div className="msg msg-a step" data-s="2"><span className="who">Agent RedLine</span><p>Bună! Vă răspund pe baza serviciilor și prețurilor configurate de afacere.</p></div>
    <div className="msg msg-v step" data-s="3"><span className="who">Vizitator</span><p>Vă las numele și telefonul pentru o programare.</p></div>
    <div className="lead-saved step" data-s="4"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><span>Client salvat: nume, telefon și cerere</span></div>
  </div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">02</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span>Configurare agent AI</h3>
      <p>Răspunde din datele afacerii și salvează numele, telefonul și cererea.</p>
      <div className="cap-chips"><span className="plan-chip both">Ambele planuri</span></div>
    </div>
  </div>
</article>
      </div>
    </div>
    <div className="cap-group">
      <h3 className="cap-group-title reveal"><span>02</span>Clienți și conversații</h3>
      <div className="caps-grid caps-grid-2">
<article className="cap reveal" style={{ "--d": "90ms", "--loop": "9s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">Ilustrație</span></span><div className="demo demo-widget">
  <div className="demo-bar browser"><i></i><i></i><i></i><span className="url">site-ul afacerii</span></div>
  <div className="site-mock">
    <div className="site-hero-mock"><i></i><i></i><i></i></div>
    <div className="site-cards"><i></i><i></i><i></i></div>
    <div className="widget-panel step" data-s="2">
      <div className="wp-head"><b><span className="logo-red">Red</span>Line</b><span>Agent AI</span></div>
      <div className="wp-body"><p className="msg-a mini step" data-s="3">Bună! Cu ce vă pot ajuta?</p><p className="msg-v mini step" data-s="4">Aș dori informații despre servicii.</p></div>
    </div>
    <div className="widget-btn step" data-s="1"><span className="pulse"></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path></svg></div>
  </div>
  <div className="widget-tag step" data-s="0"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 4l-4 16"></path></svg><span>Script copiat înainte de {"</body>"}</span></div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">03</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"></rect><path d="M3 8h18"></path><circle cx="17" cy="17" r="3.2" fill="#fff"></circle></svg></span>Chat pe site (widget)</h3>
      <p>Butonul de chat de pe site-ul afacerii deschide același agent.</p>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
    </div>
  </div>
</article>
<article className="cap reveal" style={{ "--d": "90ms", "--loop": "8s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">Ilustrație</span></span><div className="demo demo-cal">
  <div className="demo-bar"><span className="dot-red"></span><b>Programări</b><span className="demo-status">săptămâna aceasta</span></div>
  <div className="cal">
    <div className="cal-days"><span></span><span>Lun</span><span>Mar</span><span>Mie</span><span>Joi</span><span>Vin</span></div>
    <div className="cal-grid">
      <span className="cal-t">09:00</span><i></i><i></i><i></i><i></i><i></i>
      <span className="cal-t">10:00</span><i></i><i className="busy"></i><i></i><i></i><i></i>
      <span className="cal-t">11:00</span><i></i><i></i><i className="slot-new step" data-s="1"><b>Programare nouă</b></i><i></i><i></i>
      <span className="cal-t">12:00</span><i className="busy"></i><i></i><i></i><i></i><i></i>
      <span className="cal-t">13:00</span><i></i><i></i><i></i><i className="busy"></i><i></i>
    </div>
    <div className="cal-toast step" data-s="2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><span>Interval ocupat o singură dată · suprapunerile sunt blocate</span></div>
  </div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">04</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path><path d="m9 15 2 2 4-4"></path></svg></span>Programări în calendar, fără suprapuneri</h3>
      <p>Un interval se ocupă o singură dată; suprapunerile sunt blocate.</p>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
    </div>
  </div>
</article>
      </div>
      <div className="cap-rows">
        <article className="cap-row reveal" style={{ "--d": "40ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"></circle><path d="M3 20a6 6 0 0 1 12 0"></path><path d="M16 11h6M19 8v6"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">05</span> Captare lead-uri</h4>
        <p>Salvează numele, telefonul și cererea vizitatorului.</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
    </article>
        <article className="cap-row reveal" style={{ "--d": "80ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M16 4.8a3.2 3.2 0 0 1 0 6.2"></path><path d="M17.6 14.2A6.5 6.5 0 0 1 22 20"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">06</span> Listă clienți</h4>
        <p>Lista persoanelor care au lăsat datele de contact.</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
    </article>
        <article className="cap-row reveal" style={{ "--d": "120ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 18H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v2"></path><path d="M10 21l2.5-2.2H18a3 3 0 0 0 3-3v-5a3 3 0 0 0-3-3H10a3 3 0 0 0-3 3v7.5z"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">07</span> Conversații</h4>
        <p>Ce a scris vizitatorul și ce a răspuns agentul, conversație cu conversație.</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
    </article>
      </div>
    </div>
    <div className="cap-group">
      <h3 className="cap-group-title reveal"><span>03</span>Conținut și marketing</h3>
      <div className="caps-grid">
<article className="cap reveal" style={{ "--d": "270ms", "--loop": "9s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">Ilustrație</span></span><div className="demo demo-studio">
  <div className="demo-bar"><span className="dot-red"></span><b>AI Studio</b><span className="demo-status">Kling AI · cheia afacerii</span></div>
  <div className="studio-modes step" data-s="0"><span className="on">Text → video</span><span>Imagine → video</span></div>
  <div className="studio-prompt step" data-s="1"><span className="type-caret"></span><p className="type-line">Descrieți scena, mișcarea și atmosfera…</p></div>
  <div className="studio-stage">
    <div className="studio-frame step" data-s="2">
      <div className="studio-scan"></div>
      <div className="studio-play"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"></path></svg></div>
      <div className="studio-progress"><i></i></div>
    </div>
    <div className="studio-side">
      <div className="stub step" data-s="3"><b>AI Images</b><span className="badge-soon">În curând</span></div>
      <div className="stub step" data-s="4"><b>AI Content</b><span className="badge-soon">În curând</span></div>
    </div>
  </div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">08</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="2"></rect><path d="M3 8l2-4 16 0-2 4M8 4.2 6.2 8M13 4 11 8M18 4l-2 4"></path><path d="m10.5 11.5 4 2.5-4 2.5z"></path></svg></span>AI Studio cu Kling 2.6</h3>
      <p>Text→video și imagine→video, 720p sau 1080p, 5 sau 10 secunde, cu cheia Kling a clientului.</p>
      <div className="cap-chips"><span className="plan-chip both">Ambele planuri</span></div>
    </div>
  </div>
</article>
<article className="cap reveal" style={{ "--d": "180ms", "--loop": "10s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">Ilustrație</span></span><div className="demo demo-mkt">
  <div className="demo-bar"><span className="dot-red"></span><b>Marketing</b><span className="demo-status">brief → drafturi</span></div>
  <div className="mkt-brief step" data-s="0"><span>Brief</span><p className="type-line">Ce promovăm · buget · stilul postărilor</p></div>
  <div className="mkt-arrow step" data-s="1"><i></i></div>
  <div className="mkt-drafts">
    <div className="draft step" data-s="2"><span className="draft-p">Facebook</span><span className="draft-lines"><i></i><i></i></span><span className="draft-st">Așteaptă aprobare</span></div><div className="draft step" data-s="3"><span className="draft-p">Instagram</span><span className="draft-lines"><i></i><i></i></span><span className="draft-st">Așteaptă aprobare</span></div><div className="draft step" data-s="4"><span className="draft-p">TikTok</span><span className="draft-lines"><i></i><i></i></span><span className="draft-st">Așteaptă aprobare</span></div><div className="draft step" data-s="5"><span className="draft-p">YouTube</span><span className="draft-lines"><i></i><i></i></span><span className="draft-st">Așteaptă aprobare</span></div><div className="draft step" data-s="6"><span className="draft-p">Google Ads</span><span className="draft-lines"><i></i><i></i></span><span className="draft-st">Așteaptă aprobare</span></div>
  </div>
  <div className="mkt-approve step" data-s="7"><span className="ap ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg> Aprobă</span><span className="ap">Cere modificări</span><span className="ap">Respinge</span></div>
  <div className="mkt-note step" data-s="8"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><span>Nimic nu se publică fără aprobarea dumneavoastră</span></div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">09</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span>Marketing: propuneri, aprobare și programare postări</h3>
      <p>Propuneri de postări, aprobare și programare, pe cele 5 platforme.</p>
      <div className="cap-chips"><span className="plan-chip both">Ambele planuri</span></div>
    </div>
  </div>
</article>
<article className="cap reveal" style={{ "--d": "0ms", "--loop": "8s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">Ilustrație</span></span><div className="demo demo-an">
  <div className="demo-bar"><span className="dot-red"></span><b>Analitică</b><span className="demo-status">toate platformele</span></div>
  <div className="an-kpis">
    <span className="kpi step" data-s="0">Impresii</span><span className="kpi step" data-s="1">Click-uri</span><span className="kpi step" data-s="2">CTR</span><span className="kpi step" data-s="3">Costuri</span><span className="kpi step" data-s="4">Conversii</span>
  </div>
  <div className="an-charts">
    <div className="an-line">
      <svg viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true">
        <g className="grid"><line x1="0" y1="30" x2="300" y2="30"></line><line x1="0" y1="60" x2="300" y2="60"></line><line x1="0" y1="90" x2="300" y2="90"></line></g>
        <path className="draw-line" d="M0 95 C 30 90, 45 60, 75 66 S 120 80, 150 50 S 200 30, 225 40 S 270 20, 300 14"></path>
        <path className="draw-area" d="M0 95 C 30 90, 45 60, 75 66 S 120 80, 150 50 S 200 30, 225 40 S 270 20, 300 14 L300 120 L0 120z"></path>
      </svg>
      <span className="an-cap">Performanță în timp</span>
    </div>
    <div className="an-bars">
      <div className="bars"><i style={{ "--h": "62%" } as CSSProperties} data-s="0"></i><i style={{ "--h": "84%" } as CSSProperties} data-s="1"></i><i style={{ "--h": "45%" } as CSSProperties} data-s="2"></i><i style={{ "--h": "70%" } as CSSProperties} data-s="3"></i><i style={{ "--h": "55%" } as CSSProperties} data-s="4"></i></div>
      <div className="bars-x"><span>FB</span><span>IG</span><span>TT</span><span>YT</span><span>Ads</span></div>
      <span className="an-cap">Comparație platforme</span>
    </div>
  </div>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">10</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg></span>Analiză marketing</h3>
      <p>Grafice cu performanța anunțurilor pe toate platformele.</p>
      <div className="cap-chips"><span className="plan-chip both">Ambele planuri</span></div>
    </div>
  </div>
</article>
      </div>
      <div className="cap-rows">
        <article className="cap-row reveal" style={{ "--d": "40ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="6" r="2.4"></circle><path d="M5 21v-1.5A5 5 0 0 1 10 14.6"></path><path d="M12 11.5V21"></path><path d="M12 14.5h5.5l1.5 2.2"></path><path d="M16.2 11.8 12 14.5"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">11</span> Prezentator virtual</h4>
        <p>Prezentator virtual pentru materialele video.</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
    </article>
        <article className="cap-row reveal" style={{ "--d": "80ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"></path><path d="M5 11a7 7 0 0 0 14 0"></path><path d="M12 18v3"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">12</span> Voice-over</h4>
        <p>Voce peste materialele video.</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
    </article>
        <article className="cap-row reveal" style={{ "--d": "120ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="M7 15h4M13 15h4M7 11h10"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">13</span> Subtitrări</h4>
        <p>Subtitrări pe video.</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
    </article>
      </div>
    </div>
    <div className="cap-group">
      <h3 className="cap-group-title reveal"><span>04</span>Canale</h3>
      <div className="cap-rows">
        <article className="cap-row reveal" style={{ "--d": "0ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18"></path><path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">14</span> Se conectează cu website-ul firmei, preia comenzi</h4>
        <p>Legătura cu site-ul firmei, pentru a prelua comenzi.</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
    </article>
        <article className="cap-row reveal" style={{ "--d": "40ms" } as CSSProperties}>
      <span className="cap-row-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="6" cy="12" r="2.2"></circle><circle cx="18" cy="6.5" r="2.2"></circle><circle cx="18" cy="17.5" r="2.2"></circle><path d="M8 11.2 16 7.4M8 12.8 16 16.6"></path></svg></span>
      <div className="cap-row-copy">
        <h4><span className="cap-num">15</span> Conectare rețele sociale</h4>
        <p>Facebook, Instagram și TikTok. YouTube și Google Ads pot fi conectate.</p>
      </div>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
    </article>
      </div>
      <div className="caps-grid caps-grid-2">
<article className="cap reveal" style={{ "--d": "270ms", "--loop": "9s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">Ilustrație</span></span><div className="demo demo-soon demo-phone">
  <div className="demo-bar"><span className="dot-red"></span><b>AI Phone Agent</b></div>
  <div className="soon-body">
    <div className="call-mock">
      <span className="call-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"></path></svg><i className="ring r1"></i><i className="ring r2"></i><i className="ring r3"></i></span>
      <div className="wave"><i style={{ "--i": "0" } as CSSProperties}></i><i style={{ "--i": "1" } as CSSProperties}></i><i style={{ "--i": "2" } as CSSProperties}></i><i style={{ "--i": "3" } as CSSProperties}></i><i style={{ "--i": "4" } as CSSProperties}></i><i style={{ "--i": "5" } as CSSProperties}></i><i style={{ "--i": "6" } as CSSProperties}></i><i style={{ "--i": "7" } as CSSProperties}></i><i style={{ "--i": "8" } as CSSProperties}></i><i style={{ "--i": "9" } as CSSProperties}></i><i style={{ "--i": "10" } as CSSProperties}></i><i style={{ "--i": "11" } as CSSProperties}></i><i style={{ "--i": "12" } as CSSProperties}></i><i style={{ "--i": "13" } as CSSProperties}></i><i style={{ "--i": "14" } as CSSProperties}></i><i style={{ "--i": "15" } as CSSProperties}></i><i style={{ "--i": "16" } as CSSProperties}></i><i style={{ "--i": "17" } as CSSProperties}></i><i style={{ "--i": "18" } as CSSProperties}></i><i style={{ "--i": "19" } as CSSProperties}></i><i style={{ "--i": "20" } as CSSProperties}></i><i style={{ "--i": "21" } as CSSProperties}></i></div>
    </div>
    <ul className="soon-list">
      <li className="step" data-s="0">Istoric apeluri</li><li className="step" data-s="1">AI Voice Agent</li><li className="step" data-s="2">Numere de telefon</li><li className="step" data-s="3">Rutare apeluri</li><li className="step" data-s="4">Program de funcționare</li>
    </ul>
  </div>
  <p className="soon-foot">Recepție telefonică AI · răspunde la apeluri</p>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">16</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"></path></svg></span>Apeluri telefonice cu voce AI</h3>
      <p>Recepție telefonică AI care răspunde la apeluri.</p>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
    </div>
  </div>
</article>
<article className="cap reveal" style={{ "--d": "180ms", "--loop": "9s" } as CSSProperties}>
  <div className="cap-card">
    <div className="cap-stage"><span className="cap-ill"><span className="ill-label">Ilustrație</span></span><div className="demo demo-soon demo-wa">
  <div className="demo-bar"><span className="dot-red"></span><b>WhatsApp Business</b></div>
  <div className="soon-body">
    <div className="phone-mock">
      <div className="phone-top"><span className="av"></span><b>WhatsApp Business</b></div>
      <div className="phone-chat">
        <p className="bubble in step" data-s="1">Bună, vreau o programare.</p>
        <p className="bubble out step" data-s="2">Sigur! Ce serviciu doriți?</p>
        <p className="bubble in step" data-s="3">Confirmarea, vă rog.</p>
      </div>
    </div>
    <ul className="soon-list">
      <li className="step" data-s="0">Conversații</li><li className="step" data-s="1">Contacte</li><li className="step" data-s="2">Mesaje automate</li><li className="step" data-s="3">Șabloane</li><li className="step" data-s="4">Campanii</li>
    </ul>
  </div>
  <p className="soon-foot">WhatsApp Business · răspuns automat la mesaje</p>
</div></div>
    <div className="cap-meta">
      <span className="cap-num">17</span>
      <h3 className="cap-title"><span className="cap-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20l1.1-4.3A8.5 8.5 0 1 1 20.5 11.5z"></path><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8a5 5 0 0 1-2.3-2.3l.8-1-1-2z"></path></svg></span>WhatsApp cu răspuns automat</h3>
      <p>Conversații, mesaje automate și răspuns automat pe WhatsApp.</p>
      <div className="cap-chips"><span className="plan-chip prem">Premium Services</span></div>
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
      <span className="kicker"><i></i>Cum funcționează</span>
      <h2>Pașii până când agentul lucrează pentru dumneavoastră</h2>
    </div>
    <ol className="steps steps-guide">
      <span className="steps-progress" aria-hidden="true"></span>
      <li className="reveal" style={{ "--d": "0ms" } as CSSProperties}><span className="n">01</span><h3>Creezi contul business</h3><p className="step-en" lang="en">Create your business account</p></li>
      <li className="reveal" style={{ "--d": "70ms" } as CSSProperties}><span className="n">02</span><h3>Configurezi agentul AI: nume, numărul de telefon la care răspunde</h3><p className="step-en" lang="en">Configure your AI agent: name and the phone number it answers</p></li>
      <li className="reveal" style={{ "--d": "140ms" } as CSSProperties}><span className="n">03</span><h3>Conectezi widgetul pe site: chat, captare lead-uri, programări în calendar, listă clienți</h3><p className="step-en" lang="en">Connect the website widget: chat, lead capture, calendar bookings, client list</p></li>
      <li className="reveal" style={{ "--d": "210ms" } as CSSProperties}><span className="n">04</span><h3>AI Studio: video din text și imagine cu Kling 2.6</h3><p className="step-en" lang="en">AI Studio: video from text and images with Kling 2.6</p></li>
      <li className="reveal" style={{ "--d": "280ms" } as CSSProperties}><span className="n">05</span><h3>Marketing: postări propuse, aprobate și programate</h3><p className="step-en" lang="en">Marketing: posts proposed, approved and scheduled</p></li>
      <li className="reveal" style={{ "--d": "350ms" } as CSSProperties}><span className="n">06</span><h3>Conectezi Facebook, Instagram și TikTok și publici direct</h3><p className="step-en" lang="en">Connect Facebook, Instagram and TikTok and publish directly</p></li>
      <li className="reveal" style={{ "--d": "420ms" } as CSSProperties}><span className="n">07</span><h3>Analiză marketing</h3><p className="step-en" lang="en">Marketing analysis</p></li>
      <li className="reveal" style={{ "--d": "490ms" } as CSSProperties}><span className="n">08</span><h3>Agentul răspunde la apeluri cu voce AI și pe WhatsApp, în română sau engleză, după limba celui care sună</h3><p className="step-en" lang="en">The agent answers AI voice calls and WhatsApp, in Romanian or English, detecting the caller&apos;s language</p></li>
    </ol>
  </div>
</section>

<section id="preturi" className="pricing sec">
  <div className="wrap">
    <div className="sec-head reveal">
      <span className="kicker"><i></i>Prețuri</span>
      <h2>Două planuri, în funcție de ce vinde afacerea</h2>
      <p className="lead">Pentru afacerile care vând produse: Business Store. Pentru afacerile care vând servicii: Premium Services.</p>
    </div>
    <div className="price-grid">
      <article className="price-card reveal" style={{ "--d": "80ms" } as CSSProperties}>
        <p className="plan-name">RedLine Business Store</p>
        <p className="plan-price"><span>£99</span><small>/ lună</small></p>
        <p className="plan-blurb">Pentru afacerile care vând produse.</p>
                                <ul className="plan-lines">
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="9" width="16" height="12" rx="1.5"></rect><path d="M9 21V13h6v8"></path><path d="M2 9h20"></path><path d="M8 9V5.5L12 3l4 2.5V9"></path></svg></span><span>Cont business</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span><span>Agent AI</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span><span>Marketing: propuneri, aprobare și programare postări</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg></span><span>Analiză marketing</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"></rect><path d="m10 12 5 3-5 3z"></path><path d="M7 7 9 4h6l2 3"></path></svg></span><span>AI Studio cu Kling 2.6</span></li>
        </ul>
        <p className="pf-spec card-spec">AI Studio: video din text și din imagine cu Kling 2.6 (Kling AI), 720p sau 1080p, 5 sau 10 secunde, cu cheia ta Kling API.</p>
        <div className="price-cta"><Link className="btn btn-outline btn-block" href="/signup">Alege Business Store</Link></div>
      </article>
      <article className="price-card price-card-prem reveal" style={{ "--d": "200ms" } as CSSProperties}>
        <span className="ribbon">Pentru servicii</span>
        <p className="plan-name">RedLine Premium Services</p>
        <p className="plan-price"><span>£199</span><small>/ lună</small></p>
        <p className="plan-blurb">Pentru afacerile care vând servicii. Tot ce include Business Store, plus:</p>
                                <ul className="plan-lines">
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="9" width="16" height="12" rx="1.5"></rect><path d="M9 21V13h6v8"></path><path d="M2 9h20"></path><path d="M8 9V5.5L12 3l4 2.5V9"></path></svg></span><span>Cont business</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span><span>Configurare agent AI</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path></svg></span><span>Chat pe site</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.2"></circle><path d="M3 20a6 6 0 0 1 12 0"></path><path d="M16 11h6M19 8v6"></path></svg></span><span>Captare lead-uri</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.2"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M16 4.8a3.2 3.2 0 0 1 0 6.2"></path><path d="M17.6 14.2A6.5 6.5 0 0 1 22 20"></path></svg></span><span>Listă clienți</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M8 18H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v2"></path><path d="M10 21l2.5-2.2H18a3 3 0 0 0 3-3v-5a3 3 0 0 0-3-3H10a3 3 0 0 0-3 3v7.5z"></path></svg></span><span>Conversații</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"></rect><path d="m10 12 5 3-5 3z"></path><path d="M7 7 9 4h6l2 3"></path></svg></span><span>AI Studio cu Kling 2.6</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span><span>Marketing: propuneri, aprobare și programare postări</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg></span><span>Analiză marketing</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18"></path><path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path></svg></span><span>Se conectează cu website-ul firmei, preia comenzi</span></li>
          <li><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path><path d="m9 15 2 2 4-4"></path></svg></span><span>Programări prin website</span></li>
          <li className="soon-line"><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"></path></svg></span><span>Apeluri telefonice AI — în curând</span></li>
          <li className="soon-line"><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M20.4 11.6A8.4 8.4 0 0 1 7.9 18.9L3.6 20l1.1-4.2A8.4 8.4 0 1 1 20.4 11.6z"></path><path d="M8.6 9.2c.2-.5.4-.5.7-.5h.6c.2 0 .4 0 .5.4l.6 1.5c.1.2 0 .4-.2.6l-.4.4a5.8 5.8 0 0 0 2.5 2.5l.4-.4c.2-.2.4-.3.6-.2l1.5.6c.4.1.4.3.4.5v.6c0 .3 0 .5-.5.7A6 6 0 0 1 8.6 9.2z"></path></svg></span><span>WhatsApp — în curând</span></li>
          <li className="soon-line"><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="6" r="2.4"></circle><path d="M5 21v-1.5A5 5 0 0 1 10 14.6"></path><path d="M12 11.5V21"></path><path d="M12 14.5h5.5l1.5 2.2"></path><path d="M16.2 11.8 12 14.5"></path></svg></span><span>Prezentator virtual, voice-over, subtitrări, publicare rețele — în curând</span></li>
        </ul>
        <p className="pf-spec card-spec">AI Studio: video din text și din imagine cu Kling 2.6 (Kling AI), 720p sau 1080p, 5 sau 10 secunde, cu cheia ta Kling API.</p>
        <p className="card-foot"><span className="line-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 5 6.2v5.3c0 4.3 2.9 7.4 7 8.8 4.1-1.4 7-4.5 7-8.8V6.2z"></path><path d="m8.8 12.2 2.2 2.2 4.4-4.6"></path></svg></span><span>Anulare gratuită în 7 zile</span></p>
        <div className="price-cta"><Link className="btn btn-red btn-block" href="/signup">Alege Premium Services</Link></div>
      </article>
    </div>
    <p className="price-note reveal">Prețuri lunare, în lire sterline. La crearea contului alegeți dacă afacerea vinde produse (Business Store) sau servicii (Premium Services).</p>
  </div>
</section>
<section id="planuri" className="plans sec">
  <div className="wrap">
    <div className="sec-head reveal">
      <span className="kicker"><i></i>Detaliu planuri</span>
      <h2>Ce conține fiecare plan</h2>
      <p className="lead">Fiecare modul din panou, explicat pe scurt, și în ce plan este inclus.</p>
    </div>

    <div className="plan-detail">
      <div className="plan-col">
        <div className="plan-col-head reveal">
          <p className="plan-name">RedLine Business Store</p>
          <p className="plan-price small"><span>£99</span><small>/ lună</small></p>
          <p className="plan-blurb">Pentru afacerile care vând produse. 5 module în panou.</p>
        </div>
        <div className="mod-list"><article className="mod-card reveal" style={{ "--d": "0ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"></rect><rect x="14" y="3" width="7" height="5" rx="1.5"></rect><rect x="14" y="12" width="7" height="9" rx="1.5"></rect><rect x="3" y="16" width="7" height="5" rx="1.5"></rect></svg></span><h4>Prezentare</h4></div>
      <p>Pagina de start a panoului. Arată dacă agentul răspunde vizitatorilor, clienții noi, programările de azi și conversațiile, plus lista „De rezolvat”.</p>
    </article><article className="mod-card reveal" style={{ "--d": "70ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span><h4>Servicii <em>(agent AI)</em></h4></div>
      <p>Aici configurați agentul AI: numele afișat în chat, descrierea afacerii, prețurile și duratele serviciilor, tonul, instrucțiunile pentru agent, prima propoziție din chat, programul și durata unui interval. De aici porniți sau opriți răspunsul automat.</p>
    </article><article className="mod-card reveal" style={{ "--d": "140ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span><h4>Marketing</h4></div>
      <p>Completați un brief: ce promovați, cu ce buget și cum să arate postările. Asistentul pregătește drafturi pentru Facebook, Instagram, TikTok, YouTube și Google Ads. Le aprobați, cereți modificări sau le respingeți. Nimic nu se publică fără aprobarea dumneavoastră.</p>
    </article><article className="mod-card reveal" style={{ "--d": "210ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg></span><h4>Analitică</h4></div>
      <p>Grafice pentru impresii, click-uri, costuri și conversii ale reclamelor de pe cele 5 platforme, cu filtre pe platformă și perioadă și o comparație între platforme.</p>
    </article><article className="mod-card reveal" style={{ "--d": "280ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="2"></rect><path d="M3 8l2-4 16 0-2 4M8 4.2 6.2 8M13 4 11 8M18 4l-2 4"></path><path d="m10.5 11.5 4 2.5-4 2.5z"></path></svg></span><h4>AI Studio</h4></div>
      <p>Generați video cu Kling AI, din text sau dintr-o imagine, pe cheia API Kling a afacerii dumneavoastră. Generarea de imagini și textele asistate de AI sunt marcate „În curând”.</p>
    </article></div>
        <div className="not-incl reveal">
          <p className="not-incl-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg> Nu sunt incluse în Business Store</p>
          <ul>
            <li>Clienți, Conversații și Programări</li>
            <li>Website Connect și widgetul public de chat de pe site</li>
            <li>Uneltele de programări și clienți din chatul proprietarului</li>
            <li>WhatsApp Business și AI Phone Agent</li>
          </ul>
        </div>
      </div>
      <div className="plan-col plan-col-prem">
        <div className="plan-col-head reveal">
          <p className="plan-name">RedLine Premium Services</p>
          <p className="plan-price small"><span>£199</span><small>/ lună</small></p>
          <p className="plan-blurb">Pentru afacerile care vând servicii. Tot ce include Business Store, plus 6 module.</p>
        </div>
        <p className="incl-all reveal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg> Include toate modulele din Business Store: Prezentare, Servicii, Marketing, Analitică, AI Studio.</p>
        <div className="trial-note reveal detail">
          <div className="trial-head"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><b>7 zile pentru anulare gratuită</b></div>
          <p>După trecerea la Premium Services aveți 7 zile în care puteți anula gratuit, fără să vi se perceapă nimic. Dacă nu anulați în acest interval, următoarea factură este de £199/lună.</p>
          <span className="trial-pay">Plata online: în curând</span>
        </div>
        <div className="mod-list"><article className="mod-card reveal" style={{ "--d": "0ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M16 4.5a3.5 3.5 0 0 1 0 7M17.5 14a6.5 6.5 0 0 1 4 6"></path></svg></span><h4>Clienți</h4></div>
      <p>Lista persoanelor care au lăsat un nume și un telefon sau un email, cu statusul Nou sau Rezolvat.</p>
    </article><article className="mod-card reveal" style={{ "--d": "70ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path></svg></span><h4>Conversații</h4></div>
      <p>Ce a scris fiecare vizitator și ce a răspuns agentul, conversație cu conversație.</p>
    </article><article className="mod-card reveal" style={{ "--d": "140ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path><path d="m9 15 2 2 4-4"></path></svg></span><h4>Programări</h4></div>
      <p>Calendarul săptămânal cu intervalele din programul de lucru. Un interval se ocupă o singură dată, iar suprapunerile sunt blocate.</p>
    </article><article className="mod-card reveal" style={{ "--d": "210ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 4l-4 16"></path></svg></span><h4>Website Connect</h4></div>
      <p>Copiați un script pe site-ul afacerii, iar butonul de chat din colț deschide același agent AI pentru vizitatorii site-ului.</p>
    </article><article className="mod-card reveal" style={{ "--d": "280ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20l1.1-4.3A8.5 8.5 0 1 1 20.5 11.5z"></path><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8a5 5 0 0 1-2.3-2.3l.8-1-1-2z"></path></svg></span><h4>WhatsApp Business</h4><span className="badge-soon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><span>În curând</span></span></div>
      <p>Modul pregătit pentru comunicarea cu clienții prin WhatsApp Business (API-ul oficial Meta), cu secțiuni pentru conversații, contacte, mesaje automate, șabloane și campanii. Integrarea nu este încă activă.</p>
    </article><article className="mod-card reveal" style={{ "--d": "350ms" } as CSSProperties}>
      <div className="mod-top"><span className="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"></path></svg></span><h4>AI Phone Agent</h4><span className="badge-soon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><span>În curând</span></span></div>
      <p>Modul pregătit pentru un agent vocal care răspunde la apeluri și gestionează programări, cu istoric de apeluri, numere și rutare. Niciun furnizor de telefonie nu este încă conectat.</p>
    </article></div>
      </div>
    </div>

    <div className="compare reveal">
      <div className="sec-head small">
        <span className="kicker"><i></i>Comparație</span>
        <h3>Business Store £99 vs Premium Services £199</h3>
      </div>
      <div className="table-scroll">
        <table className="cmp">
          <thead>
            <tr>
              <th scope="col">Modul</th>
              <th scope="col">Ce face</th>
              <th scope="col" className="row-plan"><span className="th-plan">RedLine Business Store</span><span className="th-price">£99 / lună</span></th>
              <th scope="col" className="row-plan th-prem"><span className="th-plan">RedLine Premium Services</span><span className="th-price">£199 / lună</span></th>
            </tr>
          </thead>
          <tbody>
            <tr className="reveal" style={{ "--d": "0ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"></rect><rect x="14" y="3" width="7" height="5" rx="1.5"></rect><rect x="14" y="12" width="7" height="9" rx="1.5"></rect><rect x="3" y="16" width="7" height="5" rx="1.5"></rect></svg></span><span>Prezentare</span></th>
        <td className="row-desc">Pagina de start a panoului. Arată dacă agentul răspunde vizitatorilor, clienții noi, programările de azi și conversațiile, plus lista „De rezolvat”.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "50ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span><span>Servicii <em>(agent AI)</em></span></th>
        <td className="row-desc">Aici configurați agentul AI: numele afișat în chat, descrierea afacerii, prețurile și duratele serviciilor, tonul, instrucțiunile pentru agent, prima propoziție din chat, programul și durata unui interval. De aici porniți sau opriți răspunsul automat.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "100ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10v4h3l8 4V6l-8 4H3z"></path><path d="M18 9a4 4 0 0 1 0 6"></path><path d="M7 14v5"></path></svg></span><span>Marketing</span></th>
        <td className="row-desc">Completați un brief: ce promovați, cu ce buget și cum să arate postările. Asistentul pregătește drafturi pentru Facebook, Instagram, TikTok, YouTube și Google Ads. Le aprobați, cereți modificări sau le respingeți. Nimic nu se publică fără aprobarea dumneavoastră.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "150ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg></span><span>Analitică</span></th>
        <td className="row-desc">Grafice pentru impresii, click-uri, costuri și conversii ale reclamelor de pe cele 5 platforme, cu filtre pe platformă și perioadă și o comparație între platforme.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "200ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="2"></rect><path d="M3 8l2-4 16 0-2 4M8 4.2 6.2 8M13 4 11 8M18 4l-2 4"></path><path d="m10.5 11.5 4 2.5-4 2.5z"></path></svg></span><span>AI Studio</span></th>
        <td className="row-desc">Generați video cu Kling AI, din text sau dintr-o imagine, pe cheia API Kling a afacerii dumneavoastră. Generarea de imagini și textele asistate de AI sunt marcate „În curând”.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "250ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M16 4.5a3.5 3.5 0 0 1 0 7M17.5 14a6.5 6.5 0 0 1 4 6"></path></svg></span><span>Clienți</span></th>
        <td className="row-desc">Lista persoanelor care au lăsat un nume și un telefon sau un email, cu statusul Nou sau Rezolvat.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-no" aria-label="Nu este inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>Nu este inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "300ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path></svg></span><span>Conversații</span></th>
        <td className="row-desc">Ce a scris fiecare vizitator și ce a răspuns agentul, conversație cu conversație.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-no" aria-label="Nu este inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>Nu este inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "350ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path><path d="m9 15 2 2 4-4"></path></svg></span><span>Programări</span></th>
        <td className="row-desc">Calendarul săptămânal cu intervalele din programul de lucru. Un interval se ocupă o singură dată, iar suprapunerile sunt blocate.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-no" aria-label="Nu este inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>Nu este inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "400ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 4l-4 16"></path></svg></span><span>Website Connect</span></th>
        <td className="row-desc">Copiați un script pe site-ul afacerii, iar butonul de chat din colț deschide același agent AI pentru vizitatorii site-ului.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-no" aria-label="Nu este inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>Nu este inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
      </tr><tr className="reveal" style={{ "--d": "450ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20l1.1-4.3A8.5 8.5 0 1 1 20.5 11.5z"></path><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8a5 5 0 0 1-2.3-2.3l.8-1-1-2z"></path></svg></span><span>WhatsApp Business</span></th>
        <td className="row-desc">Modul pregătit pentru comunicarea cu clienții prin WhatsApp Business (API-ul oficial Meta), cu secțiuni pentru conversații, contacte, mesaje automate, șabloane și campanii. Integrarea nu este încă activă.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-no" aria-label="Nu este inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>Nu este inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span><span className="badge-soon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><span>În curând</span></span></td>
      </tr><tr className="reveal" style={{ "--d": "500ms" } as CSSProperties}>
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"></path></svg></span><span>AI Phone Agent</span></th>
        <td className="row-desc">Modul pregătit pentru un agent vocal care răspunde la apeluri și gestionează programări, cu istoric de apeluri, numere și rutare. Niciun furnizor de telefonie nu este încă conectat.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-no" aria-label="Nu este inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>Nu este inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span><span className="badge-soon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><span>În curând</span></span></td>
      </tr>
            
      <tr className="reveal extra">
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"></path><circle cx="12" cy="3.5" r="1"></circle></svg></span><span>Chatul proprietarului: unelte de programări și clienți</span></th>
        <td className="row-desc">În chatul din panou, proprietarul poate cere agentului să vadă, creeze sau mute programări și să vadă clienții.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-no" aria-label="Nu este inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>Nu este inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
      </tr>
      <tr className="reveal extra">
        <th scope="row"><span className="row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"></rect><path d="M3 8h18"></path><circle cx="17" cy="17" r="3.2" fill="#fff"></circle></svg></span><span>Widgetul public de chat de pe site</span></th>
        <td className="row-desc">Butonul de chat instalat pe site-ul afacerii, prin care vizitatorii vorbesc cu agentul.</td>
        <td className="row-plan"><span className="cmp-m-label">Business Store · £99</span><span className="cell-no" aria-label="Nu este inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg><b>Nu este inclus</b></span></td>
        <td className="row-plan"><span className="cmp-m-label prem">Premium Services · £199</span><span className="cell-yes" aria-label="Inclus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg><b>Inclus</b></span></td>
      </tr>
          </tbody>
        </table>
      </div>
      <p className="compare-note">WhatsApp Business și AI Phone Agent fac parte din Premium Services, dar integrările nu sunt încă active: momentan modulele arată starea „Neconectat” și ce este necesar pentru conectare.</p>
    </div>
  </div>
</section>

<section className="cta-band">
  <svg className="line" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 220 C 300 120, 600 320, 900 180 S 1300 60, 1480 140"></path></svg>
  <div className="wrap">
    <div className="reveal"><h2>Începeți cu RedLine.</h2><p>Alegeți planul potrivit pentru ce vinde afacerea: produse sau servicii.</p></div>
    <div className="reveal" style={{ "--d": "150ms", display: "flex", gap: "12px", flexWrap: "wrap" } as CSSProperties}><Link className="btn btn-red btn-lg" href="/signup">Creează cont <span className="arr"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></span></Link><a className="btn btn-white btn-lg" href="#preturi">Vezi planurile</a></div>
  </div>
</section>
</main>
<footer className="site-footer">
  <div className="wrap footer-inner">
    <div className="footer-brand reveal">
      <Link className="logo logo-lg" href="/" aria-label="RedLine"><span className="logo-red">Red</span><span className="logo-ink">Line</span></Link>
      <p>Agentul care răspunde clienților când dumneavoastră lucrați.</p>
    </div>
    <nav className="footer-nav reveal" aria-label="Subsol">
      <a href="#ce-face">Ce face platforma</a>
      <a href="#cum">Cum funcționează</a>
      <a href="#preturi">Prețuri</a>
      <a href="#planuri">Comparație planuri</a>
      <Link href="/login">Intră în cont</Link>
      <Link href="/signup">Creează cont</Link>
    </nav>
    <div className="footer-plans reveal">
      <p><b>RedLine Business Store</b> · £99 / lună</p>
      <p><b>RedLine Premium Services</b> · £199 / lună</p>
    </div>
  </div>
  <div className="wrap footer-bottom"><p>© 2026 REDLINE</p></div>
</footer>


<div className="demo-lightbox" id="demo-lightbox" role="dialog" aria-modal="true" aria-label="Demo: panoul RedLine" hidden>
  <div className="demo-lightbox-backdrop" data-demo-close></div>
  <div className="demo-lightbox-panel">
    <button type="button" className="demo-lightbox-close" data-demo-close aria-label="Închide demo">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg>
    </button>
    {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static webp, shown only inside the demo lightbox */}
    <img src="/dashboard-main.webp" width="1440" height="900" alt="Captură statică a panoului RedLine" decoding="async" />
  </div>
</div>
    </div>
  );
}
