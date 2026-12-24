# Lattice Gentle Python kit

This kit plays the same games as the
[Challenge on the page](https://systemslibrarian.github.io/crypto-lab-lattice-gentle/#challenge),
on your own computer. You need Python 3.10 or newer. There is nothing to install.

## Start here

1. Open `starters/sis.py` and read it. It already reads the matrix and multiplies it by a vector.
2. Run it. It returns the zero vector, which does not count, so it wins no games yet.

   ```sh
   python3 run_game.py starters/sis.py
   ```

3. Change the program until it wins. Then do the same with `starters/lwe.py`.

On Windows, type `py` instead of `python3`.

## The two exercises

| File | `oracle.info()` contains | Your program must return |
| --- | --- | --- |
| `sis.py` | `"A"` (3 rows, 5 columns), `"q"` = 13, `"bound"` = 3 | a list of 5 whole numbers: the short vector z |
| `lwe.py` | `"A"` (5 rows, 3 columns), `"b"` (5 numbers), `"q"` = 47, `"bound"` = 2 | a list of 3 whole numbers from 0 to 46: the secret s |

Every game makes a new random matrix.

**SIS.** You win when all of these are true:

1. Every row of A·z is 0 modulo 13.
2. At least one number in z is different from 0.
3. Every number in z is from -3 to 3.

**LWE.** The numbers b were made with a random secret s and small random errors e: b = A·s + e
modulo 47. You win when your secret leaves an error from -2 to 2 in every row. More than one secret
can fit, and each of them wins.

Every game can be won. You may call `oracle.info()` up to 8 times per game, and you return one answer.

`run_game.py` prints what happened in each game, then your success rate with a 95% interval.
Add `--trials 20` to play more games.

As on the page, your program runs in its own Python process and gets only the methods of the oracle.
The secret values stay in the other process. Your program may use 4 seconds for each game. An error, a
broken rule or more time than that ends the whole run, and the stopped game is not a win and not a loss.

## What is in the kit

- `starters/`: programs for you to finish.
- `solutions/`: one worked answer for each exercise. Try it yourself first.
- `oracle.py`: the games and their rules.
- `run_game.py`: plays the games and counts the wins.
- `labkit/separate_process.py`: runs your program in its own process.
- `labkit/`: small helper functions. You do not need to read them.
- `tests/` and `fixtures/`: checks for the kit itself. Run them with
  `python3 -m unittest discover -s tests`.

These numbers are very small, so a computer can try every possible answer. The real standards
ML-KEM and ML-DSA use far more numbers. The search in this kit says nothing about them.
