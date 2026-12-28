import { Link, useLocation } from "react-router-dom";
import Logo, { BrutalistMark } from "../components/Logo";
import { ArrowLeft, BookOpen, LayoutDashboard } from "lucide-react";

export default function NotFound() {
  const { pathname } = useLocation();

  return (
    <div className="vx-404">
      <header className="vx-404-bar">
        <Link to="/" aria-label="Voxa home" className="vx-404-logo">
          <Logo variant="light" />
        </Link>
        <span className="vx-404-badge">STATUS // 404 NOT FOUND</span>
      </header>

      <main className="vx-404-stage">
        <div className="vx-404-poster">
          <div className="vx-404-code" aria-hidden="true">404</div>
          <h1 className="vx-404-script">Room coordinates unknown.</h1>
          <p className="vx-404-copy">
            The room, document, or studio route you requested does not exist or has been archived by its host.
          </p>
          <div className="vx-404-route" title={pathname}>
            <span>ROUTE</span>
            <code>{pathname}</code>
          </div>

          <nav className="vx-404-actions" aria-label="Recovery navigation">
            <Link to="/" className="vx-404-btn is-primary">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Return Home</span>
            </Link>
            <Link to="/dashboard" className="vx-404-btn is-paper">
              <LayoutDashboard size={16} aria-hidden="true" />
              <span>Open Dashboard</span>
            </Link>
            <Link to="/docs" className="vx-404-btn is-outline">
              <BookOpen size={16} aria-hidden="true" />
              <span>Read Docs</span>
            </Link>
          </nav>
        </div>
      </main>

      <footer className="vx-404-foot">
        <span>VOXA STUDIO // 2026</span>
        <BrutalistMark color="#FAF4EC" size={34} />
      </footer>

      <style>{`
        .vx-404 {
          min-height: 100svh;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: clamp(20px, 3vw, 36px);
          background:
            radial-gradient(rgba(10, 10, 12, 0.14) 1px, transparent 1.1px) center / 18px 18px,
            #F23B13;
          color: #FAF4EC;
          overflow: clip;
        }
        .vx-404 a { text-decoration: none; }
        .vx-404 a:focus-visible { outline: 3px solid #FAF4EC; outline-offset: 4px; }

        .vx-404-bar, .vx-404-foot {
          width: min(100%, 1260px);
          margin-inline: auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .vx-404-logo .voxa-logo { width: clamp(104px, 11vw, 138px); }
        .vx-404-badge {
          font: 700 11.5px/1 var(--font-mono);
          letter-spacing: 0.14em;
          padding: 8px 12px;
          border-radius: 6px;
          background: #0A0A0C;
          color: #FAF4EC;
          border: 1.5px solid #0A0A0C;
        }

        .vx-404-stage {
          width: min(100%, 820px);
          margin: auto;
          padding-block: 28px;
        }
        .vx-404-poster {
          text-align: center;
          padding: clamp(28px, 4.5vw, 52px) clamp(18px, 4vw, 44px);
          border: 2px solid #0A0A0C;
          border-radius: 16px;
          background: #FAF4EC;
          color: #0A0A0C;
          box-shadow: 8px 9px 0 #0A0A0C;
        }
        .vx-404-code {
          font: 400 clamp(96px, 17vw, 204px)/0.84 var(--font-poster);
          letter-spacing: -0.03em;
          color: #0A0A0C;
          user-select: none;
        }
        .vx-404-script {
          margin: 8px 0 16px;
          font: 700 clamp(34px, 5.5vw, 60px)/0.95 var(--font-script);
          color: #F23B13;
          transform: rotate(-3deg);
        }
        .vx-404-copy {
          margin: 0 auto 20px;
          max-width: 48ch;
          font: 500 16px/1.55 var(--font-sans);
          color: #3E3A35;
        }
        .vx-404-route {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          max-width: 100%;
          padding: 7px 13px;
          margin-bottom: 28px;
          border-radius: 8px;
          border: 1.5px solid #0A0A0C;
          background: #FFFFFF;
          font: 650 12.5px/1.2 var(--font-mono);
        }
        .vx-404-route span {
          padding: 3px 6px;
          border-radius: 4px;
          background: #FFE600;
          color: #0A0A0C;
          font-size: 10.5px;
          font-weight: 700;
          flex-shrink: 0;
        }
        .vx-404-route code {
          font: inherit;
          color: #0A0A0C;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .vx-404-actions {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          flex-wrap: wrap;
        }
        .vx-404-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 46px;
          padding: 0 22px;
          border-radius: 100px;
          border: 1.5px solid #0A0A0C;
          font: 400 17px/1 var(--font-poster);
          letter-spacing: 0.04em;
          text-transform: uppercase;
          transition: transform 0.16s ease, background-color 0.16s ease, color 0.16s ease;
        }
        .vx-404-btn.is-primary {
          background: #0A0A0C;
          color: #FAF4EC;
        }
        .vx-404-btn.is-primary:hover {
          background: #232327;
          transform: translateY(-2px);
        }
        .vx-404-btn.is-paper {
          background: #F23B13;
          color: #FAF4EC;
        }
        .vx-404-btn.is-paper:hover {
          background: #0A0A0C;
          color: #FAF4EC;
          transform: translateY(-2px);
        }
        .vx-404-btn.is-outline {
          background: transparent;
          color: #0A0A0C;
        }
        .vx-404-btn.is-outline:hover {
          background: #0A0A0C;
          color: #FAF4EC;
          transform: translateY(-2px);
        }

        .vx-404-foot span {
          font: 700 11px/1 var(--font-mono);
          letter-spacing: 0.12em;
        }

        @media (max-width: 540px) {
          .vx-404-actions { flex-direction: column; width: 100%; }
          .vx-404-btn { width: 100%; }
          .vx-404-badge { font-size: 10px; padding: 6px 9px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .vx-404-btn { transition: none; }
          .vx-404-btn:hover { transform: none; }
        }
      `}</style>
    </div>
  );
}
