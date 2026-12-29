import { Link, useLocation } from "react-router-dom";
import Logo, { BrutalistMark } from "../components/Logo";
import { ArrowLeft, BookOpen, LayoutDashboard } from "lucide-react";

export default function NotFound() {
  const { pathname } = useLocation();

  return (
    <div className="vx-404">
      <header className="vx-404-bar">
        <Link to="/" aria-label="Voxa home" className="vx-404-logo">
          <Logo variant="light" interactive />
        </Link>
        <span className="vx-404-badge">STATUS 404</span>
      </header>

      <main className="vx-404-stage">
        <div className="vx-404-poster">
          <div className="vx-404-code" aria-hidden="true">404</div>
          <h1 className="vx-404-script">Room not found.</h1>
          <p className="vx-404-copy">
            This address does not match an active Voxa page or room. Return home, open your dashboard, or check the documentation.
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
        <span>VOXA STUDIO · 2026</span>
        <BrutalistMark color="#F23B13" size={32} />
      </footer>

      <style>{`
        .vx-404 {
          min-height: 100svh;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: clamp(20px, 3vw, 36px);
          background: #0A0A0C;
          color: #FAF4EC;
          overflow: clip;
        }
        .vx-404 a { text-decoration: none; }
        .vx-404 a:focus-visible { outline: 3px solid #FFE600; outline-offset: 4px; }

        .vx-404-bar, .vx-404-foot {
          width: min(100%, 1260px);
          margin-inline: auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .vx-404-logo .voxa-logo { width: clamp(120px, 11vw, 152px); height: auto; }
        .vx-404-badge {
          font: 700 11px/1 var(--font-mono);
          letter-spacing: 0.12em;
          padding: 8px 13px;
          border-radius: 999px;
          background: #17171D;
          color: #FAF4EC;
          border: 1px solid rgba(250, 244, 236, 0.28);
        }

        .vx-404-stage {
          width: min(100%, 820px);
          margin: auto;
          padding-block: 28px;
        }
        .vx-404-poster {
          text-align: center;
          padding: clamp(28px, 4.5vw, 52px) clamp(18px, 4vw, 44px);
          color: #FAF4EC;
        }
        .vx-404-code {
          font: 400 clamp(96px, 17vw, 204px)/0.84 var(--font-poster);
          letter-spacing: -0.03em;
          color: #FAF4EC;
          user-select: none;
        }
        .vx-404-script {
          margin: 8px 0 16px;
          font: 700 clamp(34px, 5.5vw, 60px)/0.95 var(--font-script);
          color: #FFE600;
        }
        .vx-404-copy {
          margin: 0 auto 22px;
          max-width: 48ch;
          font: 500 16px/1.55 var(--font-sans);
          color: #d9d4cd;
        }
        .vx-404-route {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          max-width: 100%;
          padding: 8px 14px;
          margin-bottom: 30px;
          border-radius: 10px;
          border: 1.5px solid rgba(250, 244, 236, 0.26);
          background: #141419;
          font: 600 13px/1.2 var(--font-mono);
        }
        .vx-404-route span {
          padding: 3px 7px;
          border-radius: 4px;
          background: #F23B13;
          color: #FAF4EC;
          font-size: 10.5px;
          font-weight: 700;
          flex-shrink: 0;
        }
        .vx-404-route code {
          font: inherit;
          color: #FAF4EC;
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
          border-radius: 999px;
          border: 1.5px solid transparent;
          font: 700 15px/1 var(--font-sans);
          transition: transform 0.16s ease, background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
        }
        .vx-404-btn.is-primary {
          background: #F23B13;
          color: #FAF4EC;
          border-color: #F23B13;
        }
        .vx-404-btn.is-primary:hover {
          background: #000000;
          border-color: #FAF4EC;
          transform: translateY(-2px);
        }
        .vx-404-btn.is-paper {
          background: #FAF4EC;
          color: #0A0A0C;
          border-color: #FAF4EC;
        }
        .vx-404-btn.is-paper:hover {
          background: #000000;
          color: #FAF4EC;
          border-color: #FAF4EC;
          transform: translateY(-2px);
        }
        .vx-404-btn.is-outline {
          background: transparent;
          color: #FAF4EC;
          border-color: rgba(250, 244, 236, 0.36);
        }
        .vx-404-btn.is-outline:hover {
          background: #FAF4EC;
          color: #0A0A0C;
          border-color: #FAF4EC;
          transform: translateY(-2px);
        }

        .vx-404-foot span {
          font: 700 11px/1 var(--font-mono);
          letter-spacing: 0.12em;
          color: #b7b1a8;
        }

        @media (max-width: 540px) {
          .vx-404-actions { flex-direction: column; width: 100%; }
          .vx-404-btn { width: 100%; }
          .vx-404-badge { font-size: 10px; padding: 6px 10px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .vx-404-btn { transition: none; }
          .vx-404-btn:hover { transform: none; }
        }
      `}</style>
    </div>
  );
}
