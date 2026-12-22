def multiply(A, x, q) -> list[int]:
    """A * x modulo q: one number for each row of A."""
    return [sum(a * value for a, value in zip(row, x)) % q for row in A]


def recover(oracle) -> list[int]:
    info = oracle.info()
    A, q, bound = info["A"], info["q"], info["bound"]
    print("A has", len(A), "rows and", len(A[0]), "columns:")
    for row in A:
        print("  ", row)
    print("q =", q, " bound =", bound)

    # z needs five numbers, one for each column of A.
    z = [0, 0, 0, 0, 0]
    print("A * z modulo q:", multiply(A, z, q))

    # TODO: find a better z.
    #   1. multiply(A, z, q) must be [0, 0, 0].
    #   2. At least one number in z must be different from 0.
    #   3. Every number in z must be from -bound to bound.
    # For now this returns the zero vector, which does not count.
    return z
