def multiply(A, x, q) -> list[int]:
    """A * x modulo q: one number for each row of A."""
    return [sum(a * value for a, value in zip(row, x)) % q for row in A]


def near_zero(value, q) -> int:
    """The same number modulo q, but close to zero: 46 becomes -1 when q is 47."""
    value = value % q
    return value - q if value > q // 2 else value


def recover(oracle) -> list[int]:
    info = oracle.info()
    A, b, q, bound = info["A"], info["b"], info["q"], info["bound"]
    print("A has", len(A), "rows and", len(A[0]), "columns:")
    for row, right_side in zip(A, b):
        print("  ", row, " b =", right_side)
    print("q =", q, " bound =", bound)

    # s needs three numbers from 0 to q - 1, one for each column of A.
    s = [0, 0, 0]
    errors = [near_zero(y - x, q) for x, y in zip(multiply(A, s, q), b)]
    print("errors b - A * s:", errors)

    # TODO: find an s for which every error is from -bound to bound.
    # For now this returns three zeros, which almost never fit.
    return s
