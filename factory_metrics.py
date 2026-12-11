"""Calibration, curriculum scores, and reward-quality statistics."""

from __future__ import annotations

import math
from collections import defaultdict
from dataclasses import dataclass
from typing import Iterable

import numpy as np

def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -30, 30)))


@dataclass
class IRTResult:
    theta: np.ndarray
    a: np.ndarray
    b: np.ndarray
    loglik: float

    def prob(self, theta=None) -> np.ndarray:
        t = self.theta if theta is None else np.atleast_1d(theta)
        return sigmoid(self.a[None, :] * (t[:, None] - self.b[None, :]))


def fit_irt_2pl(K: np.ndarray, N: np.ndarray, iters: int = 600, lr: float = 0.05,
                fixed_theta: np.ndarray | None = None, fixed_items: tuple | None = None,
                init: IRTResult | None = None, prior_sd: float = 1.5) -> IRTResult:
    K = np.asarray(K, float)
    N = np.asarray(N, float)
    S, I = K.shape
    theta = np.array(fixed_theta, float) if fixed_theta is not None else (init.theta.copy() if init is not None and len(init.theta) == S else np.zeros(S))
    if fixed_items is not None:
        a0, b0 = np.asarray(fixed_items[0], float), np.asarray(fixed_items[1], float)
        loga, b = np.log(a0), b0.copy()
    elif init is not None and len(init.b) == I:
        loga, b = np.log(init.a), init.b.copy()
    else:
        loga = np.zeros(I)
        rate = (K.sum(0) + 0.5) / (N.sum(0) + 1.0)
        b = -np.log(rate / (1 - rate))
    params = [theta, b, loga]
    m = [np.zeros_like(p) for p in params]
    v = [np.zeros_like(p) for p in params]
    free = [fixed_theta is None, fixed_items is None, fixed_items is None]
    scale = max(1.0, N.mean())
    for t in range(1, iters + 1):
        a = np.exp(loga)
        d = theta[:, None] - b[None, :]
        p = sigmoid(a[None, :] * d)
        g = (K - N * p) / scale
        grads = [
            (g * a[None, :]).sum(1) - theta / prior_sd**2 / scale,
            -(g * a[None, :]).sum(0) - b / prior_sd**2 / scale,
            (g * a[None, :] * d).sum(0) - loga / 0.5**2 / scale,
        ]
        for j in range(3):
            if not free[j]:
                continue
            m[j] = 0.9 * m[j] + 0.1 * grads[j]
            v[j] = 0.999 * v[j] + 0.001 * grads[j] ** 2
            params[j] += lr * (m[j] / (1 - 0.9**t)) / (np.sqrt(v[j] / (1 - 0.999**t)) + 1e-8)
        theta, b, loga = params
        loga = np.clip(loga, np.log(0.05), np.log(5.0))
        params[2] = loga
    a = np.exp(loga)
    p = np.clip(sigmoid(a[None, :] * (theta[:, None] - b[None, :])), 1e-9, 1 - 1e-9)
    ll = float((K * np.log(p) + (N - K) * np.log(1 - p)).sum())
    return IRTResult(theta.copy(), a.copy(), b.copy(), ll)


def irt_standard_errors(res: IRTResult, N: np.ndarray, prior_sd: float = 1.5) -> dict:
    p = res.prob()
    w = np.asarray(N, float) * (res.a[None, :] ** 2) * p * (1 - p)
    return {"se_theta": 1.0 / np.sqrt(w.sum(1) + 1 / prior_sd**2), "se_b": 1.0 / np.sqrt(w.sum(0) + 1 / prior_sd**2)}


def irt_holdout(K: np.ndarray, N: np.ndarray, frac: float = 0.2, seed: int = 0, **kw) -> dict:
    K = np.asarray(K, float)
    N = np.asarray(N, float)
    rng = np.random.default_rng(seed)
    mask = (rng.random(K.shape) < frac) & (N > 0)
    if not mask.any():
        mask.flat[0] = True
    Kt, Nt = np.where(mask, 0, K), np.where(mask, 0, N)
    res = fit_irt_2pl(Kt, Nt, **kw)
    p = np.clip(res.prob(), 1e-6, 1 - 1e-6)
    ll = float((K * np.log(p) + (N - K) * np.log(1 - p))[mask].sum())
    rate = np.clip((Kt.sum(0) + 0.5) / (Nt.sum(0) + 1.0), 1e-6, 1 - 1e-6)[None, :].repeat(K.shape[0], 0)
    base = float((K * np.log(rate) + (N - K) * np.log(1 - rate))[mask].sum())
    n = float(N[mask].sum())
    return {"heldout_ll": ll, "baseline_ll": base, "gain_per_obs": (ll - base) / max(n, 1.0), "n": n}


@dataclass
class BifactorResult:
    theta_g: np.ndarray
    theta_l: np.ndarray
    a_g: np.ndarray
    a_l: np.ndarray
    d: np.ndarray
    item_lang: np.ndarray

    def prob(self) -> np.ndarray:
        z = self.a_g[None, :] * self.theta_g[:, None] + self.a_l[None, :] * self.theta_l[:, self.item_lang] - self.d[None, :]
        return sigmoid(z)


def fit_bifactor(K: np.ndarray, N: np.ndarray, item_lang, n_lang: int, iters: int = 1500, lr: float = 0.05,
                 prior_sd: float = 1.5) -> BifactorResult:
    K = np.asarray(K, float)
    N = np.asarray(N, float)
    il = np.asarray(item_lang, int)
    S, I = K.shape
    rate = (K.sum(0) + 0.5) / (N.sum(0) + 1.0)
    params = [np.zeros(S), np.zeros((S, n_lang)), np.zeros(I), np.full(I, np.log(0.7)), -np.log(rate / (1 - rate))]
    m = [np.zeros_like(x) for x in params]
    v = [np.zeros_like(x) for x in params]
    onehot = np.eye(n_lang)[il]
    scale = max(1.0, N.mean())
    for t in range(1, iters + 1):
        tg, tl, lag, lal, d = params
        ag, al = np.exp(lag), np.exp(lal)
        tli = tl[:, il]
        p = sigmoid(ag[None, :] * tg[:, None] + al[None, :] * tli - d[None, :])
        g = (K - N * p) / scale
        grads = [
            (g * ag[None, :]).sum(1) - tg / prior_sd**2 / scale,
            (g * al[None, :]) @ onehot - tl / prior_sd**2 / scale,
            (g * tg[:, None]).sum(0) * ag - lag / 0.5**2 / scale,
            (g * tli).sum(0) * al - lal / 0.5**2 / scale,
            -g.sum(0) - d / prior_sd**2 / scale,
        ]
        for j in range(5):
            m[j] = 0.9 * m[j] + 0.1 * grads[j]
            v[j] = 0.999 * v[j] + 0.001 * grads[j] ** 2
            params[j] = params[j] + lr * (m[j] / (1 - 0.9**t)) / (np.sqrt(v[j] / (1 - 0.999**t)) + 1e-8)
        params[2] = np.clip(params[2], np.log(0.05), np.log(5.0))
        params[3] = np.clip(params[3], np.log(0.05), np.log(5.0))
    tg, tl, lag, lal, d = params
    return BifactorResult(tg, tl, np.exp(lag), np.exp(lal), d, il)


def fisher_signal(theta, a, b, normalized: bool = False):
    p = sigmoid(np.asarray(a) * (np.asarray(theta) - np.asarray(b)))
    return np.asarray(a) * (np.sqrt(p * (1 - p)) if normalized else p * (1 - p))


def policy_gradient_check(a: float, b: float, theta: float, samples: int = 400_000, normalized: bool = False,
                          seed: int = 0, group_size: int | None = 8) -> tuple:
    rng = np.random.default_rng(seed)
    p = float(sigmoid(a * (theta - b)))
    if group_size is not None:
        if group_size < 2:
            raise ValueError("group_size must be at least two")
        rate = rng.binomial(group_size, p, max(1, samples // group_size)) / group_size
        var = rate * (1 - rate)
        k = np.arange(group_size + 1)
        fraction = k / group_size
        exact = fraction * (1 - fraction)
        if normalized:
            var = np.sqrt(var)
            exact = np.sqrt(exact)
        probs = np.array([math.comb(group_size, int(i)) * p**i * (1-p)**(group_size-i) for i in k])
        return float(a * var.mean()), float(a * (probs @ exact))
    r = (rng.random(samples) < p).astype(float)
    score = np.where(r > 0, a * (1 - p), -a * p)
    adv = r - p
    if normalized:
        adv = adv / np.sqrt(p * (1 - p))
    return float(np.mean(adv * score)), float(fisher_signal(theta, a, b, normalized))


def fisher_curriculum(records: list, theta: float, k: int, normalized: bool = False, temperature: float = 0.0,
                      seed: int = 0) -> list:
    if not records or k <= 0:
        return []
    a = np.array([r.irt.get("a", 1.0) for r in records])
    b = np.array([r.irt.get("b", 0.0) for r in records])
    sig = fisher_signal(theta, a, b, normalized)
    k = min(k, len(records))
    if temperature <= 0:
        return [records[i] for i in np.argsort(-sig)[:k]]
    w = np.exp((sig - sig.max()) / temperature)
    idx = np.random.default_rng(seed).choice(len(records), size=k, replace=False, p=w / w.sum())
    return [records[i] for i in idx]


def entropy(xs) -> float:
    c = np.array(list(_count(list(xs)).values()), float)
    if c.sum() == 0:
        return 0.0
    p = c / c.sum()
    return float(-(p * np.log2(p)).sum())


def mutual_information(x, y, normalized: bool = False) -> float:
    x, y = list(x), list(y)
    if not x:
        return 0.0
    mi = entropy(x) + entropy(y) - entropy(list(zip(x, y)))
    if normalized:
        hx = entropy(x)
        return float(mi / hx) if hx > 0 else 0.0
    return float(max(mi, 0.0))


def reward_fidelity(R, Y) -> dict:
    R = np.asarray(R).astype(int)
    Y = np.asarray(Y).astype(int)
    direction = None
    n_good, n_bad = int((Y == 1).sum()), int((Y == 0).sum())
    if n_good and n_bad:
        direction = float(R[Y == 1].mean() - R[Y == 0].mean())
    evidence = {"direction": direction, "correct_n": n_good, "incorrect_n": n_bad}
    if len(R) == 0:
        return {**evidence, "rho": 0.0, "mi_bits": 0.0, "precision": 0.0, "recall": 0.0, "coverage": 0.0}
    hr = entropy(R.tolist())
    mi = mutual_information(R.tolist(), Y.tolist())
    pos = R == 1
    return {
        **evidence, "rho": float(mi / hr) if hr > 0 else 0.0,
        "mi_bits": mi,
        "precision": float(Y[pos].mean()) if pos.any() else 0.0,
        "recall": float(R[Y == 1].mean()) if (Y == 1).any() else 0.0,
        "coverage": float(pos.mean()),
    }


def answer_kl(old: dict, new: dict, alpha: float = 0.5) -> float:
    vals = []
    for key in set(old) & set(new):
        support = sorted(set(map(str, old[key])) | set(map(str, new[key])))
        po = np.array([sum(str(a) == s for a in old[key]) + alpha for s in support], float)
        pn = np.array([sum(str(a) == s for a in new[key]) + alpha for s in support], float)
        po /= po.sum()
        pn /= pn.sum()
        vals.append(float((pn * np.log(pn / po)).sum()))
    return float(np.mean(vals)) if vals else 0.0


def item_information(theta: float, a: np.ndarray, b: np.ndarray) -> np.ndarray:
    p = sigmoid(a * (theta - b))
    return a**2 * p * (1 - p)


def estimate_ability(k: np.ndarray, n: np.ndarray, a: np.ndarray, b: np.ndarray, iters: int = 50) -> float:
    th = 0.0
    for _ in range(iters):
        p = sigmoid(a * (th - b))
        g = (a * (k - n * p)).sum() - th
        h = -(a**2 * n * p * (1 - p)).sum() - 1.0
        th -= g / h
    return float(th)


def _count(xs: Iterable) -> dict:
    d = defaultdict(int)
    for x in xs:
        d[x] += 1
    return dict(d)
