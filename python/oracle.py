"""The Lattice Gentle games: fresh SIS and LWE instances with the page's own toy sizes.

SIS: you get a matrix A (3 rows, 5 columns) modulo 13. Find a short vector z, not all zeros,
with A * z = 0 modulo 13 in every row.

LWE: you get a matrix A (5 rows, 3 columns) and b = A * s + e modulo 47. Find a secret s that
leaves only small errors e.

This file is a separate Python version of the game on the page. It uses only the Python
standard library.
"""

import secrets
from collections import namedtuple
from itertools import product

EXERCISES = ("sis", "lwe")
INFO_LIMIT = 8

Sizes = namedtuple("Sizes", "rows columns q bound")
SIS = Sizes(rows=3, columns=5, q=13, bound=3)
LWE = Sizes(rows=5, columns=3, q=47, bound=2)

SisRound = namedtuple("SisRound", "A answers")
LweRound = namedtuple("LweRound", "A b secret answers")
Result = namedtuple("Result", "won title detail")

EXAMPLES = {
    "sis": "a list of 5 whole numbers, for example [1, 0, -2, 0, 3]",
    "lwe": "a list of 3 whole numbers, for example [7, 0, 31]",
}


def multiply(A, x, q):
    """A * x modulo q, one number for each row of A."""
    return [sum(a * value for a, value in zip(row, x)) % q for row in A]


def near_zero(value, q):
    """The same number modulo q, written as close to zero as possible: 46 becomes -1 when q is 47."""
    value %= q
    return value - q if value > q // 2 else value


def lwe_errors(A, b, s):
    """b - A * s in every row, as numbers near zero."""
    return [near_zero(right - left, LWE.q) for right, left in zip(b, multiply(A, s, LWE.q))]


def sis_answers(A):
    """Every vector that wins the SIS game with this matrix, in order."""
    box = product(range(-SIS.bound, SIS.bound + 1), repeat=SIS.columns)
    return [list(z) for z in box if any(z) and not any(multiply(A, z, SIS.q))]


def lwe_answers(A, b):
    """Every secret that wins the LWE game with this A and b, in order."""
    q, bound = LWE.q, LWE.bound
    (a1, a2, a3), first = A[0], b[0]
    found = []
    for s1, s2 in product(range(q), repeat=2):
        rest = first - a1 * s1 - a2 * s2
        for s3 in range(q):
            # Look at the first row alone. It rules out about nine of ten secrets.
            if (rest - a3 * s3 + bound) % q <= 2 * bound:
                s = [s1, s2, s3]
                if all(abs(error) <= bound for error in lwe_errors(A, b, s)):
                    found.append(s)
    return found


def _random_matrix(sizes, rand):
    return [[rand(sizes.q) for _ in range(sizes.columns)] for _ in range(sizes.rows)]


def draw_sis(rand=secrets.randbelow):
    """A new random matrix that has at least one short vector to find."""
    while True:
        A = _random_matrix(SIS, rand)
        answers = len(sis_answers(A))
        if answers > 0:
            return SisRound(A, answers)


def draw_lwe(rand=secrets.randbelow):
    """A new matrix, a new secret and new small errors. No secret fits without an error."""
    while True:
        A = _random_matrix(LWE, rand)
        secret = [rand(LWE.q) for _ in range(LWE.columns)]
        errors = [rand(2 * LWE.bound + 1) - LWE.bound for _ in range(LWE.rows)]
        b = [(value + error) % LWE.q for value, error in zip(multiply(A, secret, LWE.q), errors)]
        answers = lwe_answers(A, b)
        if all(any(lwe_errors(A, b, s)) for s in answers):
            return LweRound(A, b, secret, len(answers))


def read_answer(raw, exercise):
    """Check the shape of the answer. A wrong shape ends the game as an error, never as a loss."""
    wanted = f"recover(oracle) must return {EXAMPLES[exercise]}."
    length = SIS.columns if exercise == "sis" else LWE.columns
    if not isinstance(raw, (list, tuple)):
        raise TypeError(wanted)
    if len(raw) != length:
        raise ValueError(f"{wanted} Your list has {len(raw)} items.")
    answer = []
    for index, value in enumerate(raw):
        # The page cannot tell 2.0 from 2, so both are whole numbers here too.
        whole = isinstance(value, (int, float)) and not isinstance(value, bool) and value % 1 == 0
        if not whole or abs(value) > 2**53 - 1:
            raise TypeError(f"{wanted} The item at index {index} is not a whole number.")
        answer.append(int(value))
    if exercise == "lwe":
        for index, value in enumerate(answer):
            if not 0 <= value < LWE.q:
                raise ValueError(
                    f"Every number of the secret must be from 0 to {LWE.q - 1}, but the item at index {index} is {value}. "
                    f"Use % {LWE.q} to bring it into this range."
                )
    return answer


def judge_sis(z, game):
    """The three conditions of the SIS game, in the order in which they are reported."""
    q, bound = SIS.q, SIS.bound
    for number, value in enumerate(multiply(game.A, z, q), start=1):
        if value != 0:
            return Result(False, "The equations do not hold", f"Row {number} of A·z is {value} modulo {q}. Every row must be 0.")
    if not any(z):
        return Result(
            False,
            "The zero vector does not count",
            "It solves these equations for every matrix. At least one number in z must be different from 0.",
        )
    for value in z:
        if abs(value) > bound:
            return Result(
                False,
                "The vector is too long",
                f"The equations hold, but z contains {value}. Every number must be from -{bound} to {bound}.",
            )
    return Result(
        True,
        "Short vector found",
        f"Every row of A·z is 0 modulo {q}, and every number in z is from -{bound} to {bound}. {game.answers} vectors win this game.",
    )


def judge_lwe(s, game):
    """A secret wins when every row leaves a small error. More than one secret can fit."""
    bound = LWE.bound
    for number, error in enumerate(lwe_errors(game.A, game.b, s), start=1):
        if abs(error) > bound:
            return Result(
                False,
                "This secret does not fit",
                f"The error in row {number} is {error}. Every error must be from -{bound} to {bound}.",
            )
    if game.answers == 1:
        others = "No other secret fits this game."
    else:
        own = "" if s == game.secret else "not "
        others = f"{game.answers} secrets fit this game, and yours is {own}the one that was used to make b."
    return Result(True, "This secret fits every row", f"Every error is from -{bound} to {bound}. {others}")


class Game:
    """One fresh game. Your program receives its info() method as `oracle.info()`."""

    def __init__(self, exercise, fixed=None):
        if exercise not in EXERCISES:
            raise ValueError(f"choose one of: {', '.join(EXERCISES)}")
        self._exercise = exercise
        self._round = fixed or (draw_sis() if exercise == "sis" else draw_lwe())
        self._calls = 0

    def info(self, *arguments):
        """The public facts: A, q and bound, and for LWE also b."""
        self._calls += 1
        if self._calls > INFO_LIMIT:
            raise RuntimeError(f"This game allows at most {INFO_LIMIT} calls to its public helper oracles.")
        if arguments and arguments not in (([],), ((),)):  # the page cannot tell an empty list from no argument
            raise TypeError("Call oracle.info() with nothing between the parentheses.")
        sizes = SIS if self._exercise == "sis" else LWE
        facts = {"A": [list(row) for row in self._round.A], "q": sizes.q, "bound": sizes.bound}
        if self._exercise == "lwe":
            facts["b"] = list(self._round.b)
        return facts

    def finish(self, answer):
        judge = judge_sis if self._exercise == "sis" else judge_lwe
        return judge(read_answer(answer, self._exercise), self._round)


def create_game(exercise):
    return Game(exercise)
