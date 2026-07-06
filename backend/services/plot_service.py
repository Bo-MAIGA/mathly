"""Tracage de courbes cote serveur avec Matplotlib (backend Agg), export base64."""
import base64
import io

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import sympy as sp

from services.sympy_service import _parse


def tracer_fonction(expression: str, variable: str = "x",
                    x_min: float = -10, x_max: float = 10) -> str:
    """Trace f(x) et retourne l'image PNG encodee en base64."""
    x = sp.Symbol(variable)
    expr = _parse(expression)
    f = sp.lambdify(x, expr, modules=["numpy"])

    xs = np.linspace(x_min, x_max, 500)
    with np.errstate(all="ignore"):
        ys = f(xs)
    ys = np.asarray(ys, dtype=float)
    ys[~np.isfinite(ys)] = np.nan

    fig, ax = plt.subplots(figsize=(7, 4.5), dpi=100)
    ax.plot(xs, ys, linewidth=2)
    ax.axhline(0, color="gray", linewidth=0.8)
    ax.axvline(0, color="gray", linewidth=0.8)
    ax.grid(True, alpha=0.3)
    ax.set_xlabel(variable)
    ax.set_title(f"f({variable}) = {sp.pretty(expr, use_unicode=False)}", fontsize=10)

    buf = io.BytesIO()
    fig.savefig(buf, format="png", bbox_inches="tight")
    plt.close(fig)
    return base64.b64encode(buf.getvalue()).decode()
