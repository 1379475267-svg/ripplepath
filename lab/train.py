"""Train a terrain-conditioned neural cellular rule, without a deep learning runtime.

Use: python -B lab/train.py. No downloaded data or checkpoints are needed.
The JS model uses rows of W in terrain-major N/E/S/W order, then recurrent rows.
"""
import os
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"
from pathlib import Path
import argparse
import itertools
import json
import math
import numpy as np

H, SEED, STEPS = 12, 4721, 1800
ROOT = Path(__file__).resolve().parents[1]
COST = np.array([1, 3, 5])
T = np.arange(5)[:, None]
DIRS = np.eye(3, dtype=float)
FRAMES = (0, 5, 15, 30, 60, 120, 240, 480, 900, STEPS)


def make_inputs(terrain, delays):
    # The clock starts when a first incoming pulse is observed. The origin time
    # only crops all-zero frames (the recurrence has no hidden bias). No time
    # or numeric cost is supplied to the model.
    bits = delays[None, :, :] <= T[:, :, None]
    x = (DIRS[terrain][None, :, :, None] * bits[:, :, None, :]).reshape(5, -1, 12)
    due = COST[terrain][None, :] - 1
    # The latch removes cells after their first positive prediction. Train every
    # pre-latch frame and the single transition. Weight positives for balance.
    return x, (T == due).astype(float), (T <= due) * (1.0 + (T == due))


def forward(pars, x):
    w, v, b = pars
    hs = np.empty((6, x.shape[1], H))
    hs[0] = 0.0
    for i in range(5):
        hs[i+1] = np.tanh(x[i] @ w[:12] + hs[i] @ w[12:])
    return hs, hs[1:] @ v + b


def bptt(pars, x, y, weights):
    w, v, _ = pars
    hs, logits = forward(pars, x)
    z = weights.sum()
    loss = ((np.logaddexp(0., logits) - y * logits) * weights).sum() / z
    ds = (1 / (1 + np.exp(-logits)) - y) * weights / z
    dv = hs[1:].reshape(-1, H).T @ ds.ravel()
    dw = np.zeros_like(w)
    dh = np.zeros_like(hs[0])
    for i in range(4, -1, -1):
        dh = (dh + ds[i, :, None] * v) * (1 - hs[i+1] ** 2)
        dw[:12] += x[i].T @ dh
        dw[12:] += hs[i].T @ dh
        dh = dh @ w[12:].T
    margin = np.where(weights != 0, (2*y-1) * logits, np.inf).min(axis=0)
    return loss, [dw, dv, np.array([ds.sum()])], margin


def enumerate_traces():
    """All monotone four-port histories up to the true firing tick.

    An initial zero is required among delays; k means 'not yet' by tick k.
    This is a rule verification set, not a statistical holdout set.
    """
    rows = [(i, *a) for i,k in enumerate(COST)
            for a in itertools.product(range(k+1), repeat=4) if min(a) == 0]
    a = np.array(rows)
    return make_inputs(a[:, 0], a[:, 1:])


def check_gradients(pars):
    x,y,m = [v[:, ::65] for v in enumerate_traces()]
    _, g, _ = bptt(pars,x,y,m)
    eps = 1e-5
    for p,der in zip(pars,g):
        for i in np.unique(np.linspace(0, p.size-1, 9, dtype=int)):
            x0 = p.flat[i]
            p.flat[i] = x0 + eps
            a = bptt(pars,x,y,m)[0]
            p.flat[i] = x0 - eps
            b = bptt(pars,x,y,m)[0]
            p.flat[i] = x0
            assert math.isclose((a-b)/(2*eps),der.flat[i],abs_tol=2e-7)


def train():
    rng = np.random.default_rng(SEED)
    pars = [rng.normal(0,0.24,(12+H,H)),rng.normal(0,0.24,H),np.array([-1.5])]
    check_gradients(pars)
    first = [np.zeros_like(p) for p in pars]
    second = [np.zeros_like(p) for p in pars]
    traces = enumerate_traces()
    frames = []
    pool = None
    for step in range(STEPS+1):
        if step in FRAMES:
            quant = [p.round(8) for p in pars]
            ce,_,margin = bptt(quant,*traces)
            h = {"step":step,"W":quant[0].ravel().tolist(),"V":quant[1].tolist(),
                 "bias":float(quant[2][0]),"failures":int((margin<=0).sum()),
                 "minMargin":round(float(margin.min()),5),"traceLoss":round(float(ce),8)}
            frames.append(h)
            print(f"step {step:4} local traces failed {h['failures']:3}/{len(margin)} "
                  f"loss {ce:.6f} lowest logit margin {margin.min():.4f}")
        if step == STEPS:
            break
        # Simulated four incoming signals, sampled without any test map data.
        n = 256
        a = rng.integers(0,6,(n,4))
        a[np.arange(n),rng.integers(0,4,n)] = 0
        batch = np.column_stack((rng.integers(0,3,n),a))
        if pool is not None:
            batch = np.concatenate((batch,pool))
        _, g, mg = bptt(pars,*make_inputs(batch[:,0],batch[:,1:]))
        # Replay a fraction of the uncertain transitions at the next step.
        pool = batch[np.argsort(mg[:n])[:64]].copy()
        lr = 0.012 * (0.15 + 0.85 * (1-step/STEPS))
        for i,(p,d) in enumerate(zip(pars,g)):
            first[i] = .9*first[i] + .1*d
            second[i] = .999*second[i] + .001*d*d
            p -= lr * (first[i]/(1-.9**(step+1))) / (np.sqrt(second[i]/(1-.999**(step+1)))+1e-8)
    return {"name":"RippleCell","version":1,"seed":SEED,"hidden":H,
            "params":sum(p.size for p in pars),"traceCount":traces[0].shape[1],"frames":frames}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out",type=Path,default=ROOT/"src"/"weights.js")
    args = parser.parse_args()
    payload = json.dumps(train(),separators=(",",":"),allow_nan=False)
    args.out.write_text("// Generated by lab/train.py\n" + "globalThis.RippleWeights=" + payload + ";\n",
                        encoding="utf-8",newline="\n")
