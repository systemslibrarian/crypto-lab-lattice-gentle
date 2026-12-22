"""Checks for the take-home kit. Run from this folder's parent: python3 -m unittest discover -s tests"""

import contextlib
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True

import oracle  # noqa: E402
import run_game  # noqa: E402

FIXTURE = json.loads((ROOT / "fixtures" / "short-vectors.json").read_text(encoding="utf-8"))
SIS, LWE = FIXTURE["sis"], FIXTURE["lwe"]
EXAMPLES = {
    "sis": oracle.SisRound(SIS["cases"][0]["A"], 4),
    "lwe": oracle.LweRound(LWE["cases"][0]["A"], LWE["cases"][0]["b"], LWE["secret_of_example"], 3),
}
# The solution without its key idea: no "short" in the first, no "error" in the second.
CONTROLS = {
    "sis": ("range(-bound, bound + 1)", "(0, q)", "The vector is too long"),
    "lwe": ("<= bound for row", "<= 0 for row", "This secret does not fit"),
}


def example(exercise):
    return oracle.Game(exercise, EXAMPLES[exercise])


def scripted(values, asked=None):
    """Random numbers that a test chooses, in the order in which the game asks for them. `asked` keeps the range of each one."""
    left = list(values)

    def rand(limit):
        if asked is not None:
            asked.append(limit)
        return left.pop(0) if left[0] < limit else 1 / 0

    return rand


def flat(rows):
    return [value for row in rows for value in row]


class ArithmeticTests(unittest.TestCase):
    def test_the_sizes_are_those_of_the_page(self):
        for sizes, data, rows, columns in ((oracle.SIS, SIS, "n", "m"), (oracle.LWE, LWE, "m", "n")):
            self.assertEqual(sizes, (data[rows], data[columns], data["q"], data["bound"]))
        self.assertEqual(oracle.INFO_LIMIT, 8)

    def test_the_searches_agree_with_numpy(self):
        for case in SIS["cases"]:
            self.assertEqual(oracle.sis_answers(case["A"]), case["solutions"], case["name"])
        for case in LWE["cases"]:
            found = oracle.lwe_answers(case["A"], case["b"])
            self.assertEqual(found, [pair["s"] for pair in case["solutions"]], case["name"])
            self.assertEqual([oracle.lwe_errors(case["A"], case["b"], s) for s in found], [pair["e"] for pair in case["solutions"]])
        self.assertEqual(oracle.sis_answers(SIS["unsolvable"]), [])


class GameTests(unittest.TestCase):
    def test_every_answer_in_the_fixture_gets_the_same_decision_as_on_the_page(self):
        for exercise in oracle.EXERCISES:
            for row in FIXTURE[exercise]["answers_to_example"]:
                result = example(exercise).finish(row["answer"])
                self.assertEqual(result, (row["won"], row["title"], row["detail"]))

    def test_wrong_shapes_are_refused_with_the_words_of_the_page(self):
        for exercise in oracle.EXERCISES:
            for row in FIXTURE[exercise]["refused"]:
                with self.assertRaises((TypeError, ValueError)) as caught:
                    example(exercise).finish(row["answer"])
                self.assertEqual(str(caught.exception), row["error"])
            for wrong in (None, bytes(3), bytes(5), {1, 2, 3}):
                with self.assertRaises(TypeError):
                    example(exercise).finish(wrong)

    def test_the_page_cannot_tell_a_tuple_or_2_point_0_so_the_kit_accepts_them(self):
        self.assertTrue(example("sis").finish((2.0, -2, -0.0, 3, 0)).won)
        self.assertTrue(example("lwe").finish((2, 15.0, 12)).won)

    def test_each_win_condition_matters_on_its_own(self):
        titles = [example("sis").finish(z).title for z in ([2, -2, 0, 3, 0], [2, -2, 0, 3, 1], [0] * 5, [2, 11, 0, 3, 0])]
        self.assertEqual(
            titles,
            ["Short vector found", "The equations do not hold", "The zero vector does not count", "The vector is too long"],
        )
        fitting = LWE["cases"][0]["solutions"][0]
        for row, error in enumerate(fitting["e"]):
            b = list(LWE["cases"][0]["b"])
            b[row] = (b[row] + 3 - error) % 47
            result = oracle.judge_lwe(fitting["s"], EXAMPLES["lwe"]._replace(b=b))
            self.assertFalse(result.won)
            self.assertIn(f"The error in row {row + 1} is 3.", result.detail)

    def test_info_gives_public_values_only_and_stops_after_eight_calls(self):
        self.assertEqual(example("sis").info(), {"A": SIS["cases"][0]["A"], "q": 13, "bound": 3})
        game = example("lwe")
        for _ in range(8):
            facts = game.info()
            self.assertEqual(facts, {"A": LWE["cases"][0]["A"], "b": LWE["cases"][0]["b"], "q": 47, "bound": 2})
            facts["A"][0][0] = -1
        with self.assertRaisesRegex(RuntimeError, "at most 8 calls"):
            game.info()
        for arguments in (("A",), (None,), ([], [])):
            with self.assertRaisesRegex(TypeError, "nothing between the parentheses"):
                example("sis").info(*arguments)

    def test_every_game_is_new_and_can_be_won(self):
        sis = [oracle.draw_sis() for _ in range(4)]
        self.assertEqual(len({str(game.A) for game in sis}), 4)
        for game in sis:
            self.assertEqual(game.answers, len(oracle.sis_answers(game.A)))
            self.assertGreater(game.answers, 0)
        lwe = [oracle.draw_lwe() for _ in range(4)]
        self.assertEqual(len({str(game.A) for game in lwe}), 4)
        self.assertGreater(len({str(game.secret) for game in lwe}), 1)
        for game in lwe:
            self.assertTrue(oracle.judge_lwe(game.secret, game).won)
            self.assertTrue(any(oracle.lwe_errors(game.A, game.b, game.secret)))

    def test_a_game_that_cannot_be_played_is_drawn_again(self):
        good = SIS["cases"][1]
        asked = []
        drawn = oracle.draw_sis(scripted(flat(SIS["unsolvable"]) + flat(good["A"]), asked))
        self.assertEqual(drawn, (good["A"], 10))
        self.assertEqual(asked, [13] * 30)
        first, exact = LWE["cases"][0], LWE["exact"]
        shifted = [error + 2 for error in first["solutions"][0]["e"]]
        values = flat(exact["A"]) + exact["secret"] + [2] * 5 + flat(first["A"]) + LWE["secret_of_example"] + shifted
        self.assertEqual(oracle.draw_lwe(scripted(values)), EXAMPLES["lwe"])
        asked = []
        wrapped = oracle.draw_lwe(scripted(flat(first["A"]) + [0, 0, 0] + [0, 1, 3, 4, 1], asked))
        self.assertEqual((wrapped.b, wrapped.secret), ([45, 46, 1, 2, 46], [0, 0, 0]))
        self.assertEqual(asked, [47] * 18 + [5] * 5)
        # The last column is (1, 0, 0, 0, 1). With the errors (1, 0, 0, 0, 1), the secret (5, 6, 8) solves b exactly.
        hidden = [27, 13, 1, 1, 46, 0, 16, 13, 0, 18, 16, 0, 22, 0, 1] + [5, 6, 7] + [3, 2, 2, 2, 3]
        values = hidden + flat(first["A"]) + LWE["secret_of_example"] + shifted
        self.assertEqual(oracle.draw_lwe(scripted(values)), EXAMPLES["lwe"])


class ProgramTests(unittest.TestCase):
    def test_solutions_win_fresh_games_and_the_controls_do_not(self):
        for exercise in oracle.EXERCISES:
            path = ROOT / "solutions" / f"{exercise}.py"
            old, new, title = CONTROLS[exercise]
            source = path.read_text(encoding="utf-8")
            self.assertEqual(source.count(old), 1)
            with tempfile.TemporaryDirectory() as folder, contextlib.redirect_stdout(io.StringIO()):
                control = Path(folder) / f"{exercise}.py"
                control.write_text(source.replace(old, new), encoding="utf-8")
                for _ in range(2):
                    self.assertTrue(run_game.play(run_game.load_program(path)(), exercise).won, exercise)
                    lost = run_game.play(run_game.load_program(control)(), exercise)
                    self.assertEqual((lost.won, lost.title), (False, title))

    def test_the_command_line_picks_the_exercise_and_counts(self):
        for name, line in (
            ("solutions/sis.py", "sis: 1/1 wins"),
            ("solutions/lwe.py", "lwe: 1/1 wins"),
            ("starters/sis.py", "sis: 0/1 wins"),
            # Three zeros fit a new LWE game with probability 1 in 43,000.
            ("starters/lwe.py", "lwe: 0/1 wins"),
        ):
            command = [sys.executable, "-B", str(ROOT / "run_game.py"), str(ROOT / name), "--trials", "1"]
            done = subprocess.run(command, capture_output=True, text=True, check=True)
            self.assertIn(line, done.stdout)


if __name__ == "__main__":
    unittest.main()
