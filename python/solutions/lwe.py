from itertools import product


def recover(oracle) -> list[int]:
    info = oracle.info()
    A, b, q, bound = info["A"], info["b"], info["q"], info["bound"]

    def error_size(row, right_side, s) -> int:
        """The size of the error b - A * s in one row."""
        difference = (right_side - sum(a * x for a, x in zip(row, s))) % q
        # Modulo 47, a difference of 46 is an error of -1. Its size is 1, not 46.
        return min(difference, q - difference)

    # Each of the 3 numbers is from 0 to 46, so there are 47 ** 3 = 103,823 candidates.
    for tried, s in enumerate(product(range(q), repeat=3), start=1):
        # Keep s only if every row leaves a small error.
        # all() stops at the first row that does not fit. This makes the search fast.
        if all(error_size(row, right_side, s) <= bound for row, right_side in zip(A, b)):
            print("Found", s, "at candidate number", tried)
            return list(s)

    return [0, 0, 0]  # not reached: every game has an answer
