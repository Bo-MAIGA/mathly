"""Calcul symbolique SymPy : 10 operations (solve, integrate, diff, limit, ...)."""
import sympy as sp
from sympy.parsing.sympy_parser import (
    implicit_multiplication_application, parse_expr, standard_transformations
)

_TRANSFORMS = standard_transformations + (implicit_multiplication_application,)


def _parse(expression: str) -> sp.Expr:
    return parse_expr(expression.replace("^", "**"), transformations=_TRANSFORMS)


def calculer(operation: str, expression: str, variable: str = "x",
             bornes: list[float] | None = None) -> dict:
    """Retourne {"resultat": str, "latex": str}. Leve ValueError si operation inconnue."""
    x = sp.Symbol(variable)
    expr = _parse(expression)

    if operation == "solve":
        res = sp.solve(expr, x)
    elif operation == "integrate":
        if bornes and len(bornes) == 2:
            res = sp.integrate(expr, (x, bornes[0], bornes[1]))
        else:
            res = sp.integrate(expr, x)
    elif operation == "diff":
        res = sp.diff(expr, x)
    elif operation == "limit":
        point = bornes[0] if bornes else 0
        res = sp.limit(expr, x, point)
    elif operation == "simplify":
        res = sp.simplify(expr)
    elif operation == "expand":
        res = sp.expand(expr)
    elif operation == "factor":
        res = sp.factor(expr)
    elif operation == "series":
        res = sp.series(expr, x, 0, 6)
    elif operation == "matrix":
        res = sp.Matrix(sp.sympify(expression)).rref()[0]
    elif operation == "evaluate":
        res = expr.evalf()
    else:
        raise ValueError(f"Operation inconnue : {operation}")

    return {"resultat": str(res), "latex": sp.latex(res)}
