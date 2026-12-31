import { oauthErrorMessage, roomDestination } from "../utils/roomDestination";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "./AuthLayout";
import TurnstileWidget from "../components/TurnstileWidget";
import { authAPI, buildGoogleAuthUrl } from "../services/api";
import { ArrowRight, Check, Eye, EyeOff, Loader2 } from "lucide-react";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(() =>
    oauthErrorMessage(searchParams.get("oauth_error") || searchParams.get("error") || "")
  );
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleAvailable, setGoogleAvailable] = useState(true);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("oauth_error") || url.searchParams.has("error")) {
      url.searchParams.delete("oauth_error");
      url.searchParams.delete("error");
      const cleanSearch = url.searchParams.toString();
      window.history.replaceState(
        {},
        document.title,
        `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ""}${url.hash}`
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    authAPI
      .getProviders()
      .then(({ data }) => {
        if (!active) return;
        if (data?.google === false) {
          setGoogleAvailable(false);
        }
        const turnstileEnabled = Boolean(data?.turnstile?.enabled ?? data?.turnstile);
        const siteKey = data?.turnstile?.siteKey || data?.turnstileSiteKey || "";
        if (turnstileEnabled && siteKey) {
          setTurnstileSiteKey(siteKey);
        }
      })
      .catch(() => {
        // Keep Google entry enabled on transient capability check errors
      });
    return () => {
      active = false;
    };
  }, []);

  const emailDone = /\S+@\S+\.\S+/.test(formData.email.trim());
  const passwordDone = formData.password.trim().length > 0;

  const passState = useMemo(
    () => ({
      name: formData.email.includes("@")
        ? formData.email.split("@")[0]
        : "",
      email: formData.email,
      steps: [
        { id: "email", num: "01", label: "EMAIL", done: emailDone },
        { id: "key", num: "02", label: "KEY", done: passwordDone },
      ],
    }),
    [formData.email, emailDone, passwordDone]
  );

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || googleLoading) return;
    setError("");
    if (!formData.email.trim() || !formData.password.trim()) {
      setError("Enter your work email and password to continue.");
      return;
    }
    if (turnstileSiteKey && !turnstileToken) {
      setError("Complete the verification check before signing in.");
      return;
    }
    setLoading(true);
    const result = await login(formData.email, formData.password, turnstileToken);
    if (result.success) {
      navigate(roomDestination(location.search || window.location.search), { replace: true });
    } else {
      setError(result.error);
      if (turnstileSiteKey) {
        setTurnstileToken("");
        setTurnstileResetKey((k) => k + 1);
      }
    }
    setLoading(false);
  };

  const handleGoogleLogin = () => {
    if (loading || googleLoading) return;
    if (!googleAvailable) {
      setError("Google sign-in is not configured on this server. Use email and password instead.");
      return;
    }
    setError("");
    setGoogleLoading(true);
    window.location.assign(
      buildGoogleAuthUrl({ from: "login", search: location.search || window.location.search })
    );
  };

  return (
    <AuthLayout
      onGoogle={handleGoogleLogin}
      googleLoading={googleLoading}
      googleAvailable={googleAvailable}
      loading={loading}
      error={error}
      passState={passState}
    >
      <form onSubmit={handleSubmit} noValidate className="vx-auth-form">
        <div className="vx-ledger-grid">
          <div className={`vx-ledger-cell${error ? " is-invalid" : ""}`}>
            <div className="vx-ledger-cell-head">
              <label htmlFor="login-email">
                <span className="vx-ledger-num">01</span> Work email
              </label>
              {emailDone && (
                <span className="vx-ledger-cell-done" aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </div>
            <input
              id="login-email"
              type="email"
              name="email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              aria-invalid={!!error}
              required
              placeholder="email@example.com"
              className="vx-auth-input"
            />
          </div>

          <div className={`vx-ledger-cell${error ? " is-invalid" : ""}`}>
            <div className="vx-ledger-cell-head">
              <label htmlFor="login-password">
                <span className="vx-ledger-num">02</span> Password
              </label>
              {passwordDone && (
                <span className="vx-ledger-cell-done" aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </div>
            <div className="vx-auth-input-wrap">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                value={formData.password}
                onChange={handleChange}
                aria-invalid={!!error}
                required
                placeholder="Enter your password"
                className="vx-auth-input has-toggle"
              />
              <button
                type="button"
                className="vx-auth-eye"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? (
                  <EyeOff size={17} aria-hidden="true" />
                ) : (
                  <Eye size={17} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {turnstileSiteKey && (
          <TurnstileWidget
            siteKey={turnstileSiteKey}
            action="login"
            resetKey={turnstileResetKey}
            onToken={(token) => {
              setTurnstileToken(token);
              if (token && error) setError("");
            }}
            onExpire={() => setError("Verification expired. Please confirm again.")}
            onError={() => setError("Verification could not load. Reload the page and try again.")}
          />
        )}

        <div className="vx-ledger-action">
          <div className="vx-ledger-hint">
            <strong>Return to workspace</strong>
            <span>Restores your recent rooms, boards, and code buffers.</span>
          </div>

          <div className="vx-ledger-cta-wrap">
            <button
              type="submit"
              disabled={loading}
              aria-label="Step inside to sign in to room"
              className="vx-auth-submit"
            >
              {loading ? (
                <>
                  <Loader2
                    className="vx-auth-spinner"
                    size={19}
                    aria-hidden="true"
                  />{" "}
                  Signing in…
                </>
              ) : (
                <>
                  Step inside <ArrowRight size={19} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </AuthLayout>
  );
}

export default Login;
