from itertools import product


def recover(oracle) -> list[int]:
    info = oracle.info()
    A, q, bound = info["A"], info["q"], info["bound"]

    # The answer must be short: only the numbers from -bound to bound may appear in it.
    # That leaves 7 choices for each of the 5 numbers, so 7 ** 5 = 16,807 candidates.
    choices = range(-bound, bound + 1)

    for tried, z in enumerate(product(choices, repeat=5), start=1):
        # The zero vector solves the equations for every matrix, so it does not count.
        if not any(z):
            continue
        # Keep z only if every row of A gives 0 modulo q.
        if all(sum(a * x for a, x in zip(row, z)) % q == 0 for row in A):
            print("Found", z, "at candidate number", tried)
            return list(z)

    return [0, 0, 0, 0, 0]  # not reached: every game has an answer
