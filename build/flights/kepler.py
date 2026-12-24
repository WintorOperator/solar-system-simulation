import numpy as np
np.seterr(all="ignore")
def stumpff(z):
    z = np.asarray(z, float); C = np.empty_like(z); S = np.empty_like(z); a = np.abs(z) < 1e-2; p = z >= 1e-2; n = z <= -1e-2
    q = z[a]; C[a] = 1/2 - q/24 + q*q/720 - q**3/40320 + q**4/3628800; S[a] = 1/6 - q/120 + q*q/5040 - q**3/362880 + q**4/39916800
    s = np.sqrt(z[p]); C[p] = (1 - np.cos(s)) / z[p]; S[p] = (s - np.sin(s)) / s**3
    s = np.sqrt(-z[n]); C[n] = (np.cosh(s) - 1) / -z[n]; S[n] = (np.sinh(s) - s) / s**3
    return C, S
def prop(x0, v0, mu, tau):
    """two-body motion from one state to many moments (seconds)"""
    tau = np.atleast_1d(np.asarray(tau, float)); x0, v0 = np.asarray(x0, float), np.asarray(v0, float)
    if mu == 0: return x0 + v0 * tau[:, None], np.repeat(v0[None], len(tau), 0)
    r0 = np.sqrt(x0 @ x0); q = np.sqrt(mu); s0 = x0 @ v0 / q; al = 2 / r0 - v0 @ v0 / mu; sg = np.sign(tau) + (tau == 0)
    if al > 1e-14: chi = q * tau * al
    elif al < -1e-14:
        a = 1 / al; w = -2 * mu * al * tau / (x0 @ v0 + sg * np.sqrt(-mu * a) * (1 - r0 * al)); chi = np.where(w > 0, sg * np.sqrt(-a) * np.log(np.where(w > 0, w, 1)), q * tau / r0)
        small = np.abs(q * tau / r0) < .3 * np.sqrt(-a); chi = np.where(small, q * tau / r0, chi)
    else: chi = q * tau / r0
    for _ in range(60):
        z = al * chi * chi; z = np.clip(z, -1e5, None); C, S = stumpff(z); F = s0 * chi**2 * C + (1 - al * r0) * chi**3 * S + r0 * chi - q * tau
        d = s0 * chi * (1 - z * S) + (1 - al * r0) * chi**2 * C + r0; dd = s0 * (1 - z * C) + (1 - al * r0) * chi * (1 - z * S)
        step = 5 * F / (d + np.sign(d) * np.sqrt(np.abs(16 * d * d - 20 * F * dd))); chi = chi - step
        if np.all(np.abs(step) < 1e-9 * (1 + np.abs(chi))): break
    z = al * chi * chi; C, S = stumpff(z); f = 1 - chi**2 * C / r0; g = tau - chi**3 * S / q; x = f[:, None] * x0 + g[:, None] * v0; r = np.sqrt((x * x).sum(1))
    fd = q / (r * r0) * chi * (z * S - 1); gd = 1 - chi**2 * C / r; return x, fd[:, None] * x0 + gd[:, None] * v0
def arc(a, b, mu, t):
    """a, b: rows [t days, x, v] at both ends. Free fall from a, plus a smooth correction that lands exactly on b."""
    T = (b[0] - a[0]) * 86400; tau = (np.atleast_1d(t) - a[0]) * 86400; x, _ = prop(a[1:4], a[4:7], mu, tau); xe, ve = prop(a[1:4], a[4:7], mu, [T]); dx, dv = b[1:4] - xe[0], b[4:7] - ve[0]; s = (tau / T)[:, None]
    return x + (3 * s**2 - 2 * s**3) * dx + (s**3 - s**2) * T * dv
