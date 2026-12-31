import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft, Check, Code2, Keyboard, Loader2, LogOut, Mic, MicOff, Minus,
  PenTool, Plus, RotateCcw, Save, Sliders, Volume2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import { loadPrefs, resetPrefs, savePrefs } from "../utils/preferences";
import Logo from "../components/Logo";
import UserAvatar from "../components/UserAvatar";

const CANVAS_STYLES = [
  { id: "plain", label: "Plain white", desc: "Clean studio sheet" },
  { id: "dots", label: "Dot grid", desc: "Subtle alignment dots" },
  { id: "grid", label: "Blueprint grid", desc: "Technical 24px lines" },
];

const DEFAULT_VIEWS = [
  { id: "whiteboard", label: "Whiteboard" },
  { id: "split", label: "Split pane" },
  { id: "code", label: "Code editor" },
];

const EDITOR_LANGUAGES = [
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "python", label: "Python" },
  { id: "cpp", label: "C++" },
];

const EDITOR_THEMES = [
  { id: "sync", label: "Follow studio" },
  { id: "light", label: "Warm paper" },
  { id: "dark", label: "Obsidian" },
];

const SHORTCUT_GROUPS = [
  {
    group: "Dashboard",
    items: [
      { keys: ["N"], label: "Focus new room name" },
      { keys: ["/"], label: "Search recent rooms" },
    ],
  },
  {
    group: "Live Room",
    items: [
      { keys: ["Ctrl", "K"], label: "Command palette" },
      { keys: ["Alt", "1 / 2 / 3"], label: "Whiteboard / Split / Code" },
      { keys: ["G"], label: "Cycle canvas grid" },
      { keys: ["V"], label: "Select & move tool" },
      { keys: ["P"], label: "Freehand pen tool" },
      { keys: ["R"], label: "Rectangle shape" },
      { keys: ["T"], label: "Add text note" },
      { keys: ["E"], label: "Object eraser tool" },
      { keys: ["Ctrl", "Z"], label: "Undo last stroke" },
      { keys: ["Shift", "M"], label: "Toggle microphone" },
      { keys: ["?"], label: "Show shortcuts guide" },
    ],
  },
];

function readInitialPrefs() {
  const stored = loadPrefs();
  return {
    ...stored,
    editorTheme: stored.editorTheme || "sync",
  };
}

export default function Settings() {
  const { user, logout, updateProfile } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [draftDisplayName, setDraftDisplayName] = useState(null);
  const displayName = draftDisplayName ?? (user?.name || "");
  const [prefs, setPrefs] = useState(readInitialPrefs);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);

  // Live microphone audio meter state
  const [micActive, setMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micNote, setMicNote] = useState("");
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);

  const stopMicTest = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close?.().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicActive(false);
    setMicLevel(0);
  }, []);

  useEffect(() => () => stopMicTest(), [stopMicTest]);

  const updatePref = (key, value) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);

    const saved = savePrefs(prefs);
    setPrefs({ ...saved, editorTheme: saved.editorTheme || prefs.editorTheme || "sync" });

    const trimmedName = displayName.trim();
    let profileError = "";
    if (trimmedName && trimmedName !== (user?.name || "") && typeof updateProfile === "function") {
      const result = await updateProfile({ name: trimmedName });
      if (!result?.success) {
        profileError = result?.error || "Could not update profile name";
      }
    }

    setSaving(false);
    if (profileError) {
      toast?.error(profileError);
      return;
    }
    setDirty(false);
    setDraftDisplayName(null);
    setSavedAt(new Date());
    toast?.success("Studio preferences saved");
  };

  const handleReset = () => {
    const defaults = resetPrefs();
    setPrefs({ ...defaults, editorTheme: "sync" });
    setDraftDisplayName(null);
    setDirty(false);
    setSavedAt(new Date());
    toast?.info("Preferences reset to studio defaults");
  };

  const handleSignOut = () => {
    stopMicTest();
    logout();
    navigate("/login", { replace: true });
  };

  const toggleMicTest = async () => {
    if (micActive) {
      stopMicTest();
      setMicNote("Microphone test stopped.");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicNote("Browser microphone access is unavailable in this environment.");
      return;
    }

    setMicNote("Requesting microphone permission...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioContextCtor) {
        const ctx = new AudioContextCtor();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const sample = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const avg = sum / data.length;
          setMicLevel(Math.min(100, Math.round((avg / 110) * 100)));
          rafRef.current = requestAnimationFrame(sample);
        };
        rafRef.current = requestAnimationFrame(sample);
      }
      setMicActive(true);
      setMicNote("Live input active. Audio stays local and is never recorded.");
    } catch {
      stopMicTest();
      setMicNote("Microphone permission denied or no input device detected.");
    }
  };

  const displayTitle = displayName.trim() || user?.name || "Studio Member";
  const isGoogleOnly = Boolean(user?.googleLinked) && user?.hasPassword === false;
  const authMethodLabel = isGoogleOnly
    ? "Google sign-in"
    : user?.googleLinked
      ? "Google + Email"
      : "Email & Password";

  return (
    <div className="vx-settings">
      <header className="vx-set-top">
        <div className="vx-set-width vx-set-top-row">
          <Link to="/dashboard" className="vx-set-logo" aria-label="Voxa dashboard">
            <Logo />
          </Link>
          <span className="vx-set-crumb">STUDIO DESK / PREFERENCES</span>
          <div className="vx-set-top-actions">
            <Link to="/dashboard" className="vx-set-ghost-btn">
              <ArrowLeft size={15} aria-hidden="true" /> Back to Dashboard
            </Link>
            <button type="button" className="vx-set-out-btn" onClick={handleSignOut}>
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="vx-set-width vx-set-main">
        <section className="vx-set-head">
          <div>
            <h1>Preferences<span style={{ color: "var(--red)" }}>.</span></h1>
            <p className="vx-set-lead">
              Choose how rooms open, adjust your editor and test your microphone.
            </p>
          </div>
          <div className="vx-set-status-pill" aria-live="polite">
            <span className={`vx-set-dot${dirty ? " is-dirty" : ""}`} aria-hidden="true" />
            {dirty
              ? "Unsaved changes"
              : savedAt
                ? `Saved at ${savedAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`
                : "Synced with rooms"}
          </div>
        </section>

        <div className="vx-set-grid">
          <form className="vx-set-col" onSubmit={handleSave}>
            {/* Canvas & Whiteboard Defaults */}
            <section className="vx-set-card" aria-labelledby="set-canvas-heading">
              <div className="vx-set-card-head">
                <span className="vx-set-badge"><PenTool size={15} aria-hidden="true" /> 01</span>
                <div>
                  <h2 id="set-canvas-heading">Canvas & Workspace Defaults</h2>
                  <p>Applied automatically when you launch or join any studio room.</p>
                </div>
              </div>

              <div className="vx-set-field">
                <span className="vx-set-label">Default canvas background</span>
                <div className="vx-set-choice-grid" role="group" aria-label="Default canvas background">
                  {CANVAS_STYLES.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      className="vx-set-choice"
                      aria-pressed={prefs.canvasStyle === bg.id}
                      onClick={() => updatePref("canvasStyle", bg.id)}
                    >
                      <span className={`vx-set-swatch swatch-${bg.id}`} aria-hidden="true" />
                      <strong>{bg.label}</strong>
                      <small>{bg.desc}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="vx-set-field">
                <span className="vx-set-label">Default room layout</span>
                <div className="vx-set-seg" role="group" aria-label="Default room layout">
                  {DEFAULT_VIEWS.map((view) => (
                    <button
                      key={view.id}
                      type="button"
                      aria-pressed={prefs.defaultView === view.id}
                      onClick={() => updatePref("defaultView", view.id)}
                    >
                      {view.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Code Editor Defaults */}
            <section className="vx-set-card" aria-labelledby="set-editor-heading">
              <div className="vx-set-card-head">
                <span className="vx-set-badge"><Code2 size={15} aria-hidden="true" /> 02</span>
                <div>
                  <h2 id="set-editor-heading">Collaborative Code Editor</h2>
                  <p>Personal display defaults for Monaco + Yjs coding sessions.</p>
                </div>
              </div>

              <div className="vx-set-row-2">
                <div className="vx-set-field">
                  <span className="vx-set-label">Default editor font size</span>
                  <div className="vx-set-stepper">
                    <button
                      type="button"
                      aria-label="Decrease font size"
                      disabled={prefs.editorFontSize <= 12}
                      onClick={() => updatePref("editorFontSize", Math.max(12, prefs.editorFontSize - 1))}
                    >
                      <Minus size={15} aria-hidden="true" />
                    </button>
                    <output aria-live="polite">{prefs.editorFontSize}px</output>
                    <button
                      type="button"
                      aria-label="Increase font size"
                      disabled={prefs.editorFontSize >= 20}
                      onClick={() => updatePref("editorFontSize", Math.min(20, prefs.editorFontSize + 1))}
                    >
                      <Plus size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="vx-set-field">
                  <span className="vx-set-label">Default language</span>
                  <div className="vx-set-seg" role="group" aria-label="Default code language">
                    {EDITOR_LANGUAGES.map((lang) => (
                      <button
                        key={lang.id}
                        type="button"
                        aria-pressed={prefs.editorLanguage === lang.id}
                        onClick={() => updatePref("editorLanguage", lang.id)}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="vx-set-field">
                <span className="vx-set-label">Editor surface sync</span>
                <div className="vx-set-seg" role="group" aria-label="Editor surface sync">
                  {EDITOR_THEMES.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={prefs.editorTheme === theme.id}
                      onClick={() => updatePref("editorTheme", theme.id)}
                    >
                      {theme.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className={`vx-set-code-preview${prefs.editorTheme === "light" ? " is-light" : ""}`}
                style={{ fontSize: `${prefs.editorFontSize}px` }}
                aria-label="Editor font size preview"
              >
                <code>{`const room = await voxa.connect({ lang: "${prefs.editorLanguage}", crdt: "yjs" });`}</code>
              </div>
            </section>

            {/* Voice, Audio & Motion */}
            <section className="vx-set-card" aria-labelledby="set-audio-heading">
              <div className="vx-set-card-head">
                <span className="vx-set-badge"><Volume2 size={15} aria-hidden="true" /> 03</span>
                <div>
                  <h2 id="set-audio-heading">Voice, Cues & Motion</h2>
                  <p>Peer-to-peer WebRTC defaults and accessibility controls.</p>
                </div>
              </div>

              <div className="vx-set-toggles">
                <div className="vx-set-toggle-row">
                  <div>
                    <strong>Mute microphone on room join</strong>
                    <span>Enter every call muted until you press M or click unmute.</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Mute microphone on room join"
                    aria-checked={prefs.muteOnJoin}
                    className="vx-set-switch is-compact"
                    onClick={() => updatePref("muteOnJoin", !prefs.muteOnJoin)}
                  >
                    <span className="vx-set-track" aria-hidden="true"><span /></span>
                  </button>
                </div>

                <div className="vx-set-toggle-row">
                  <div>
                    <strong>Room sound cues</strong>
                    <span>Subtle audio chime when teammates join or send a message.</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Room sound cues"
                    aria-checked={prefs.soundCues}
                    className="vx-set-switch is-compact"
                    onClick={() => updatePref("soundCues", !prefs.soundCues)}
                  >
                    <span className="vx-set-track" aria-hidden="true"><span /></span>
                  </button>
                </div>

                <div className="vx-set-toggle-row">
                  <div>
                    <strong>Reduce interface motion</strong>
                    <span>Minimize spring animations and transitions across studio pages.</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Reduce interface motion"
                    aria-checked={prefs.reducedMotion}
                    className="vx-set-switch is-compact"
                    onClick={() => updatePref("reducedMotion", !prefs.reducedMotion)}
                  >
                    <span className="vx-set-track" aria-hidden="true"><span /></span>
                  </button>
                </div>
              </div>

              <div className="vx-set-mic-box">
                <div className="vx-set-mic-top">
                  <button
                    type="button"
                    className={`vx-set-mic-btn${micActive ? " is-live" : ""}`}
                    onClick={toggleMicTest}
                  >
                    {micActive ? <MicOff size={15} aria-hidden="true" /> : <Mic size={15} aria-hidden="true" />}
                    {micActive ? "Stop mic check" : "Test microphone input"}
                  </button>
                  <div className="vx-set-vu" aria-label="Microphone input level" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={micLevel}>
                    {Array.from({ length: 12 }, (_, idx) => {
                      const threshold = (idx + 1) * 8;
                      const lit = micActive && micLevel >= threshold;
                      return (
                        <span
                          key={idx}
                          className={lit ? (idx >= 9 ? "is-hot" : "is-lit") : ""}
                        />
                      );
                    })}
                  </div>
                </div>
                {micNote && <p className="vx-set-mic-note" role="status">{micNote}</p>}
              </div>
            </section>

            <div className="vx-set-submit-bar">
              <button type="submit" className="vx-set-save-btn" disabled={saving}>
                {saving
                  ? <Loader2 size={16} className="vx-set-spin" aria-hidden="true" />
                  : dirty
                    ? <Save size={16} aria-hidden="true" />
                    : <Check size={16} aria-hidden="true" />}
                {saving ? "Saving..." : dirty ? "Save preferences" : "Preferences saved"}
              </button>
              <button type="button" className="vx-set-reset-btn" disabled={saving} onClick={handleReset}>
                <RotateCcw size={15} aria-hidden="true" /> Reset defaults
              </button>
            </div>
          </form>

          <aside className="vx-set-rail">
            {/* Account Identity Poster Card */}
            <section className="vx-set-id-card" aria-labelledby="set-account-heading">
              <div className="vx-set-id-top">
                <span className="vx-set-avatar" aria-hidden="true">
                  <UserAvatar avatar={user?.avatar} name={displayTitle} email={user?.email} />
                </span>
                <div>
                  <span className="vx-set-id-tag">ACTIVE MEMBER</span>
                  <h2 id="set-account-heading">{displayTitle}</h2>
                  <p>{user?.email || "studio@voxa.dev"}</p>
                </div>
              </div>

              <div className="vx-set-id-auth">
                <span className="vx-set-id-auth-badge">{authMethodLabel}</span>
                <p className="vx-set-id-auth-note">
                  {isGoogleOnly
                    ? "Signed in through Google with no local Voxa password. Manage your password in your Google Account."
                    : user?.googleLinked
                      ? "Your account accepts both Google sign-in and your local email password."
                      : "Signed in with your Voxa email and password."}
                </p>
              </div>

              <div className="vx-set-id-field">
                <label htmlFor="pref-display-name">Account display name</label>
                <input
                  id="pref-display-name"
                  type="text"
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => {
                    setDraftDisplayName(e.target.value);
                    setDirty(true);
                  }}
                  placeholder="Your display name"
                />
              </div>

              <div className="vx-set-id-actions">
                <Link to="/dashboard" className="vx-set-id-link">
                  <Sliders size={15} aria-hidden="true" /> Open Dashboard
                </Link>
                <button type="button" className="vx-set-id-out" onClick={handleSignOut}>
                  <LogOut size={15} aria-hidden="true" /> Sign out
                </button>
              </div>
            </section>

            {/* Keyboard Shortcuts Reference Sheet */}
            <section className="vx-set-card vx-set-keys-card" aria-labelledby="set-keys-heading">
              <div className="vx-set-card-head">
                <span className="vx-set-badge"><Keyboard size={15} aria-hidden="true" /> KEYS</span>
                <div>
                  <h2 id="set-keys-heading">Keyboard Shortcuts</h2>
                  <p>Fast navigation across dashboard and room canvas.</p>
                </div>
              </div>

              {SHORTCUT_GROUPS.map((section) => (
                <div key={section.group} className="vx-set-key-group">
                  <h3>{section.group}</h3>
                  <ul>
                    {section.items.map((item) => (
                      <li key={item.label}>
                        <span>{item.label}</span>
                        <span className="vx-set-keycaps">
                          {item.keys.map((k) => <kbd key={k}>{k}</kbd>)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          </aside>
        </div>
      </main>

      <footer className="vx-set-width vx-set-foot">
        <span>© 2026 Voxa Studio</span>
        <Link to="/dashboard">Dashboard</Link>
        <Link to="/docs">Docs</Link>
        <Link to="/changelog">Changelog</Link>
        <Link to="/privacy">Privacy</Link>
      </footer>

      <style>{`
        .vx-settings {
          --ink: #0A0A0C;
          --paper: #FAF4EC;
          --card: #FFFCF7;
          --red: #F23B13;
          --lemon: #FFE600;
          --quiet: #5F5B54;
          --rule: #D6CEC2;
          min-height: 100svh;
          display: flex;
          flex-direction: column;
          background: var(--paper);
          color: var(--ink);
          font: 500 15.5px/1.5 var(--font-sans);
          letter-spacing: -0.015em;
        }
        .vx-settings :is(h1,h2,h3,p,ul) { margin: 0; }
        .vx-settings a { color: inherit; text-decoration: none; }
        .vx-settings button { font: inherit; cursor: pointer; }
        .vx-settings :is(a,button,input):focus-visible { outline: 3px solid var(--red); outline-offset: 3px; }
        .vx-set-width { width: min(92%, 1260px); margin-inline: auto; }
        .vx-set-spin { animation: vx-set-rot 0.85s linear infinite; }
        @keyframes vx-set-rot { to { transform: rotate(360deg); } }

        .vx-set-top { border-bottom: 1.5px solid var(--ink); background: var(--paper); }
        .vx-set-top-row {
          min-height: 76px;
          display: flex;
          align-items: center;
          gap: 18px;
          flex-wrap: wrap;
          padding-block: 10px;
        }
        .vx-set-logo .voxa-logo { width: 124px; }
        .vx-set-crumb {
          border-left: 1px solid var(--rule);
          padding-left: 18px;
          font: 700 11px/1.4 var(--font-mono);
          letter-spacing: 0.1em;
          color: var(--quiet);
        }
        .vx-set-top-actions {
          margin-left: auto;
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .vx-settings .vx-set-ghost-btn,
        .vx-settings .vx-set-out-btn {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          min-height: 38px;
          padding: 0 15px;
          border-radius: 40px;
          border: 1.5px solid var(--ink);
          background: transparent;
          color: var(--ink);
          font: 700 13.5px/1 var(--font-sans);
          transition: background-color 0.16s ease, color 0.16s ease;
        }
        .vx-settings .vx-set-out-btn { background: var(--ink); color: var(--paper); }
        .vx-settings .vx-set-ghost-btn:hover { background: var(--ink); color: var(--paper); }
        .vx-settings .vx-set-out-btn:hover { background: #26262B; color: #FFFFFF; }

        .vx-set-main { padding-block: clamp(28px, 4.2svh, 48px) 64px; flex: 1; }
        .vx-set-head {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: 32px;
          flex-wrap: wrap;
        }
        .vx-set-eyebrow {
          display: inline-block;
          font: 700 11px/1.2 var(--font-mono);
          letter-spacing: 0.14em;
          color: var(--red);
          margin-bottom: 8px;
        }
        .vx-set-head h1 {
          font: 400 clamp(44px, 5vw, 68px)/1.02 var(--font-poster);
          text-transform: uppercase;
          letter-spacing: -0.025em;
          color: var(--ink);
          margin-bottom: 14px;
        }
        .vx-set-head h1 em {
          display: inline-block;
          font: 700 1.12em/0.95 var(--font-script);
          text-transform: none;
          color: var(--red);
          margin-left: 0.04em;
          transform: rotate(-4deg);
        }
        .vx-set-lead {
          margin-top: 6px;
          max-width: 58ch;
          color: var(--quiet);
          font-size: 15px;
        }
        .vx-set-status-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 14px;
          border-radius: 30px;
          border: 1.5px solid var(--ink);
          background: var(--card);
          font: 700 12px/1 var(--font-mono);
        }
        .vx-set-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #10B981;
          border: 1px solid var(--ink);
        }
        .vx-set-dot.is-dirty { background: var(--red); }

        .vx-set-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.38fr) minmax(290px, 0.85fr);
          gap: 24px;
          align-items: start;
        }
        .vx-set-col, .vx-set-rail {
          display: flex;
          flex-direction: column;
          gap: 22px;
          min-width: 0;
        }
        .vx-set-card {
          background: var(--card);
          border: 1px solid #d8cfc3;
          border-radius: 14px;
          padding: 24px;
          box-shadow: none;
          display: flex;
          flex-direction: column;
          gap: 18px;
        }
        .vx-set-card-head {
          display: flex;
          align-items: flex-start;
          gap: 14px;
        }
        .vx-set-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 10px;
          border-radius: 8px;
          background: var(--ink);
          color: var(--paper);
          font: 700 11px/1 var(--font-mono);
          flex-shrink: 0;
        }
        .vx-set-card-head h2 {
          font: 750 21px/1.14 var(--font-sans);
          letter-spacing: -0.015em;
        }
        .vx-set-card-head p {
          margin-top: 3px;
          font-size: 13.5px;
          color: var(--quiet);
        }

        .vx-set-field { display: flex; flex-direction: column; gap: 9px; min-width: 0; }
        .vx-set-label {
          font: 700 11.5px/1.2 var(--font-mono);
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: var(--quiet);
        }
        .vx-set-row-2 {
          display: grid;
          grid-template-columns: auto minmax(0, 1fr);
          gap: 20px;
          align-items: start;
        }
        .vx-set-choice-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }
        .vx-set-choice {
          text-align: left;
          padding: 12px;
          border-radius: 10px;
          border: 1.5px solid #C9BFB2;
          background: #FFFFFF;
          color: var(--ink);
          display: flex;
          flex-direction: column;
          gap: 5px;
          transition: border-color 0.16s ease, box-shadow 0.16s ease;
        }
        .vx-set-choice:hover { border-color: var(--ink); background: #F5EFE6; }
        .vx-set-choice[aria-pressed="true"] {
          border-color: var(--ink);
          background: var(--paper);
          box-shadow: 2px 3px 0 var(--ink);
        }
        .vx-set-choice strong { font-size: 14px; font-weight: 750; }
        .vx-set-choice small { font-size: 12px; color: var(--quiet); }
        .vx-set-swatch {
          height: 36px;
          border-radius: 6px;
          border: 1px solid #D6CEC2;
          margin-bottom: 4px;
          background: #FFFFFF;
        }
        .vx-set-swatch.swatch-dots {
          background-image: radial-gradient(#999187 1.1px, transparent 1.1px);
          background-size: 10px 10px;
        }
        .vx-set-swatch.swatch-grid {
          background-image:
            linear-gradient(to right, #E2DAD0 1px, transparent 1px),
            linear-gradient(to bottom, #E2DAD0 1px, transparent 1px);
          background-size: 12px 12px;
        }
        .vx-set-choice[aria-pressed="true"] .vx-set-swatch {
          border: 1.5px solid var(--red);
        }

        .vx-set-seg {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .vx-set-seg button {
          flex: 1;
          min-width: 82px;
          min-height: 38px;
          padding: 6px 10px;
          border-radius: 8px;
          border: 1.5px solid #C9BFB2;
          background: #FFFFFF;
          color: var(--ink);
          font: 650 12.5px/1.1 var(--font-sans);
        }
        .vx-set-seg button:hover { background: var(--ink); border-color: var(--ink); color: var(--paper); }
        .vx-set-seg button[aria-pressed="true"] {
          background: var(--ink);
          border-color: var(--ink);
          color: var(--paper);
        }

        .vx-set-switch {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          width: 100%;
          min-height: 38px;
          padding: 8px 12px;
          border-radius: 10px;
          border: 1.5px solid #C9BFB2;
          background: #FFFFFF;
          color: var(--ink);
          font: 600 13px/1.3 var(--font-sans);
          text-align: left;
        }
        .vx-set-switch:hover { border-color: var(--ink); }
        .vx-set-switch.is-compact { width: auto; padding: 4px; border: 0; background: transparent; }
        .vx-set-track {
          width: 44px;
          height: 24px;
          border-radius: 999px;
          background: #D6CEC2;
          border: 1.5px solid var(--ink);
          padding: 2px;
          display: inline-flex;
          align-items: center;
          flex-shrink: 0;
          transition: background-color 0.16s ease;
        }
        .vx-set-track > span {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: var(--ink);
          transition: transform 0.16s ease;
        }
        .vx-set-switch[aria-checked="true"] .vx-set-track { background: var(--lemon); }
        .vx-set-switch[aria-checked="true"] .vx-set-track > span { transform: translateX(20px); }

        .vx-set-stepper {
          display: inline-flex;
          align-items: center;
          border: 1.5px solid var(--ink);
          border-radius: 10px;
          background: #FFFFFF;
          overflow: hidden;
          width: fit-content;
        }
        .vx-set-stepper button {
          width: 40px;
          height: 38px;
          border: 0;
          background: transparent;
          color: var(--ink);
          display: inline-grid;
          place-items: center;
        }
        .vx-set-stepper button:hover:not(:disabled) { background: var(--ink); color: var(--paper); }
        .vx-set-stepper button:disabled { opacity: 0.35; cursor: not-allowed; }
        .vx-set-stepper output {
          min-width: 56px;
          text-align: center;
          font: 700 13px/1 var(--font-mono);
          border-inline: 1px solid #DFD5C7;
          padding: 0 10px;
        }

        .vx-set-code-preview {
          padding: 14px 16px;
          border-radius: 10px;
          background: var(--ink);
          color: var(--paper);
          font-family: var(--font-mono);
          overflow-x: auto;
          border: 1.5px solid var(--ink);
        }
        .vx-set-code-preview.is-light {
          background: var(--paper);
          color: var(--ink);
        }

        .vx-set-toggles { display: flex; flex-direction: column; gap: 12px; }
        .vx-set-toggle-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding-block: 10px;
          border-bottom: 1px solid #E8E0D5;
        }
        .vx-set-toggle-row:last-child { border-bottom: 0; padding-bottom: 0; }
        .vx-set-toggle-row strong { display: block; font-size: 14.5px; font-weight: 700; }
        .vx-set-toggle-row span { font-size: 13px; color: var(--quiet); }

        .vx-set-mic-box {
          padding: 16px;
          border-radius: 10px;
          background: var(--paper);
          border: 1.5px solid #D6CEC2;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .vx-set-mic-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          flex-wrap: wrap;
        }
        .vx-set-mic-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          min-height: 40px;
          padding: 0 18px;
          border-radius: 40px;
          border: 1.5px solid var(--ink);
          background: var(--ink);
          color: var(--paper);
          font: 700 13px/1 var(--font-mono);
        }
        .vx-set-mic-btn:hover { background: #26262B; }
        .vx-set-mic-btn.is-live { background: var(--red); border-color: var(--ink); color: var(--paper); }
        .vx-set-mic-btn.is-live:hover { background: #C82B0A; }
        .vx-set-vu {
          display: flex;
          align-items: flex-end;
          gap: 5px;
          height: 26px;
        }
        .vx-set-vu span {
          width: 7px;
          height: 100%;
          border-radius: 3px;
          background: #DFD7CB;
          border: 1px solid #C5BCB0;
          transition: background-color 0.08s ease;
        }
        .vx-set-vu span.is-lit { background: #10B981; border-color: var(--ink); }
        .vx-set-vu span.is-hot { background: var(--red); border-color: var(--ink); }
        .vx-set-mic-note { font: 600 12.5px/1.4 var(--font-mono); color: var(--quiet); }

        .vx-set-submit-bar {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
        }
        .vx-set-save-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          height: 48px;
          padding: 0 26px;
          border-radius: 40px;
          border: 1.5px solid var(--ink);
          background: var(--red);
          color: var(--paper);
          font: 400 18px/1 var(--font-poster);
          letter-spacing: 0.04em;
          text-transform: uppercase;
          box-shadow: none;
        }
        .vx-set-save-btn:hover:not(:disabled) { background: var(--ink); color: var(--paper); }
        .vx-set-save-btn:disabled { opacity: 0.7; cursor: wait; }
        .vx-set-reset-btn {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          height: 46px;
          padding: 0 18px;
          border-radius: 40px;
          border: 1.5px solid var(--ink);
          background: transparent;
          color: var(--ink);
          font: 700 13.5px/1 var(--font-sans);
        }
        .vx-set-reset-btn:hover:not(:disabled) { background: var(--ink); color: var(--paper); }

        /* Obsidian Account Identity Card */
        .vx-set-id-card {
          background: var(--ink);
          color: var(--paper);
          border: 1.5px solid var(--ink);
          border-radius: 14px;
          padding: 24px;
          box-shadow: none;
          display: flex;
          flex-direction: column;
          gap: 18px;
        }
        .vx-set-id-top { display: flex; align-items: center; gap: 14px; min-width: 0; }
        .vx-set-avatar {
          width: 52px;
          height: 52px;
          border-radius: 50%;
          background: var(--red);
          color: var(--paper);
          display: inline-grid;
          place-items: center;
          font: 750 22px/1 var(--font-sans);
          flex-shrink: 0;
          overflow: hidden;
          border: 0;
        }
        .vx-set-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .vx-set-id-tag {
          display: inline-block;
          font: 700 10px/1 var(--font-mono);
          letter-spacing: 0.12em;
          color: var(--lemon);
          margin-bottom: 4px;
        }
        .vx-settings .vx-set-id-top h2 {
          font: 750 20px/1.15 var(--font-sans);
          color: var(--paper);
          overflow-wrap: anywhere;
        }
        .vx-set-id-top p {
          font: 500 12.5px/1.4 var(--font-mono);
          color: #B8B2A9;
          overflow-wrap: anywhere;
        }
        .vx-set-id-auth {
          padding: 12px 14px;
          border-radius: 10px;
          border: 1px solid #2D2D33;
          background: #141418;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .vx-set-id-auth-badge {
          align-self: flex-start;
          padding: 3px 8px;
          border-radius: 6px;
          background: var(--lemon);
          color: var(--ink);
          font: 700 10.5px/1.2 var(--font-mono);
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }
        .vx-set-id-auth-note {
          font-size: 12.5px;
          line-height: 1.45;
          color: #D6CFC5;
        }
        .vx-set-id-field { display: flex; flex-direction: column; gap: 6px; }
        .vx-set-id-field label {
          font: 700 11px/1.2 var(--font-mono);
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #C7C1B8;
        }
        .vx-set-id-field input {
          height: 42px;
          padding: 0 12px;
          border-radius: 8px;
          border: 1.5px solid #35353B;
          background: #17171B;
          color: var(--paper);
          font: 550 14px/1 var(--font-sans);
        }
        .vx-set-id-field input:focus { outline: none; border-color: var(--paper); }
        .vx-set-id-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .vx-settings .vx-set-id-link,
        .vx-settings .vx-set-id-out {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          min-height: 40px;
          border-radius: 30px;
          font: 700 13px/1 var(--font-sans);
          border: 1.5px solid #3F3F46;
          background: transparent;
          color: var(--paper);
        }
        .vx-settings a.vx-set-id-link {
          background: var(--paper);
          color: var(--ink);
          border-color: var(--paper);
        }
        .vx-settings a.vx-set-id-link:hover {
          background: #E9E0D3;
          color: var(--ink);
        }
        .vx-settings .vx-set-id-out:hover {
          background: #26262C;
          border-color: var(--paper);
          color: #FFFFFF;
        }

        /* Shortcuts Card */
        .vx-set-key-group { display: flex; flex-direction: column; gap: 8px; }
        .vx-set-key-group h3 {
          font: 700 11px/1 var(--font-mono);
          text-transform: uppercase;
          letter-spacing: 0.12em;
          color: var(--red);
        }
        .vx-set-key-group ul { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 6px; }
        .vx-set-key-group li {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 6px 0;
          border-bottom: 1px solid #EAE2D7;
          font-size: 13.5px;
        }
        .vx-set-key-group li:last-child { border-bottom: 0; }
        .vx-set-keycaps { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; }
        .vx-set-keycaps kbd {
          display: inline-grid;
          place-items: center;
          min-width: 24px;
          height: 24px;
          padding: 0 6px;
          border-radius: 6px;
          border: 1px solid var(--ink);
          border-bottom-width: 2px;
          background: var(--paper);
          font: 700 11px/1 var(--font-mono);
        }

        .vx-set-foot {
          margin-top: auto;
          border-top: 1px solid var(--rule);
          padding-block: 18px;
          display: flex;
          align-items: center;
          gap: 18px;
          flex-wrap: wrap;
          font-size: 13px;
          color: var(--quiet);
        }
        .vx-set-foot span { margin-right: auto; }
        .vx-set-foot a:hover { color: var(--ink); text-decoration: underline; }

        @media (max-width: 960px) {
          .vx-set-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 680px) {
          .vx-set-crumb { display: none; }
          .vx-set-row-2, .vx-set-choice-grid { grid-template-columns: 1fr; }
          .vx-set-card, .vx-set-id-card { padding: 18px; }
          .vx-set-id-actions { grid-template-columns: 1fr; }
          .vx-set-top-actions { width: 100%; justify-content: space-between; margin-left: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .vx-settings * { transition: none !important; animation: none !important; }
        }
      `}</style>
    </div>
  );
}
