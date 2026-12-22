import 'crypto-lab-hidden-bit/experiments/style.css'
import {
  mountStudentWorkspace,
  type StudentExercise,
  type StudentWorkspace,
} from 'crypto-lab-hidden-bit/experiments'

import lweSolution from '../python/solutions/lwe.py?raw'
import sisSolution from '../python/solutions/sis.py?raw'
import lweStarter from '../python/starters/lwe.py?raw'
import sisStarter from '../python/starters/sis.py?raw'
import { INFO_LIMIT, createShortVectorChallenge } from './challenge/short-vectors'

/** The shared panel can also run JavaScript. This lab offers Python only, so this is never shown. */
const UNUSED_JAVASCRIPT = 'async function attack() { return []; }'

const NOTES = {
  href: 'https://eprint.iacr.org/2026/1098',
  label: 'Menezes (2026), A gentle introduction to lattice-based cryptography: the source of the examples in Exhibit 4',
}
const BUDGET = `Reading the numbers is free, and you may do it up to ${INFO_LIMIT} times. You get one answer per game.`

const SIS_API =
  'def recover(oracle) -> list[int]. Call oracle.info() with nothing between the parentheses. It returns a dictionary with "A" (a list of 3 rows, each with 5 numbers), "q" (13) and "bound" (3).'

export const sis: StudentExercise<number[]> = {
  id: 'sis',
  label: 'SIS: find a short vector',
  description:
    'SIS means Short Integer Solution. You get a matrix A with 3 rows and 5 columns. Find five small numbers z, not all 0, that turn every row of A·z into 0 modulo 13.',
  inputHint:
    'Return a list of five whole numbers from -3 to 3. Modulo 13, the numbers 10 and -3 are equal, but only -3 is short.',
  apiHint: SIS_API,
  metric: {
    kind: 'recovery',
    explanation:
      'Success is the share of fresh games you won. A game counts as won only when z solves all three equations, is not the zero vector, and has only numbers from -3 to 3. The result is about these toy sizes. It says nothing about the sizes in real standards.',
  },
  card: {
    construction:
      'A is a random matrix with numbers from 0 to 12. Everything is calculated modulo 13. The length of z is the size of its largest number, without the sign. For example, (1, 0, -3, 0, 2) has length 3. This length is also called the infinity norm. It must be at most 3. This limit is the bound B in Exhibit 4.',
    game: 'Return a vector z that solves all three equations: every row of A·z is 0 modulo 13. At least one number in z must be different from 0, and every number must be from -3 to 3.',
    budget: BUDGET,
    predict:
      'Before you run anything, work out how many vectors have five numbers from -3 to 3. Each of them, except the zero vector, solves a random matrix with probability 1/2,197. How many answers do you expect in one game?',
    links: [
      NOTES,
      { href: 'https://doi.org/10.6028/NIST.FIPS.204', label: 'FIPS 204: ML-DSA, a signature standard that uses lattices' },
    ],
  },
  starter: UNUSED_JAVASCRIPT,
  python: { starter: sisStarter, apiHint: SIS_API },
  worked: {
    source: UNUSED_JAVASCRIPT,
    pythonSource: sisSolution,
    title: 'Try every short vector',
    prediction:
      'You should win every game: 100% success. The program can test all 16,807 short vectors, and every game has an answer among them.',
    explanation:
      'Each of the five numbers has 7 possible values, so there are 7 × 7 × 7 × 7 × 7 = 16,807 short vectors. The program tests them one by one. It returns the first one that is not zero and solves all three equations. On average, between 7 and 8 vectors win a game. The number is always even: when z wins, -z wins too. The bound is important. The vector (0, 0, 0, 0, 13) solves the equations for every matrix, because 13 is 0 modulo 13, but it is too long to count. Linear algebra alone is not enough either. A program that solves the three equations modulo 13, writes every number from -6 to 6 and returns the first solution it finds wins only about 1 game in 6, because most solutions are too long. This lab has no repaired version of SIS, because the only weakness here is the small size. With every further equation, a vector is 13 times less likely to solve all of them, so this search has to test about 13 times as many vectors. Real attacks do not try every vector. They use lattice reduction, as in Exhibit 3, and real standards choose sizes for which this is believed to take far too long as well.',
  },
  createGame: () => createShortVectorChallenge('sis'),
}

const LWE_API =
  'def recover(oracle) -> list[int]. Call oracle.info() with nothing between the parentheses. It returns a dictionary with "A" (a list of 5 rows, each with 3 numbers), "b" (a list of 5 numbers), "q" (47) and "bound" (2).'

export const lwe: StudentExercise<number[]> = {
  id: 'lwe',
  label: 'LWE: find a secret behind noisy equations',
  description:
    'LWE means Learning With Errors. You get five equations for three secret numbers, one equation for each row of the matrix A. A small random error was added to every equation. Find a secret that fits all five.',
  inputHint: 'Return a list of three whole numbers from 0 to 46.',
  apiHint: LWE_API,
  metric: {
    kind: 'recovery',
    explanation:
      'Success is the share of fresh games you won. A game counts as won only when your secret leaves an error from -2 to 2 in all five equations. It does not have to be the secret that was used to make b. The result is about these toy sizes. It says nothing about the sizes in real standards.',
  },
  card: {
    construction:
      'A is a random matrix and s is a random secret, both with numbers from 0 to 46. The errors e are random whole numbers from -2 to 2. The game calculates b = A·s + e modulo 47. You get A and b, but not s and e.',
    game: 'Return a secret for which every error b - A·s is from -2 to 2. Modulo 47, a difference of 46 is an error of -1. In about 3 of 4 games, more than one secret fits. Each of them wins.',
    budget: BUDGET,
    predict:
      'Before you run anything, decide what happens when a program ignores the errors and solves the five equations exactly. Does it find a secret?',
    notes: [
      'If your program tests many secrets, check one row at a time and stop at the first row that does not fit. This is much faster than calculating all five rows.',
    ],
    links: [
      NOTES,
      {
        href: 'https://doi.org/10.6028/NIST.FIPS.203',
        label: 'FIPS 203: ML-KEM, a standard whose security is related to the module version of LWE',
      },
    ],
  },
  starter: UNUSED_JAVASCRIPT,
  python: { starter: lweStarter, apiHint: LWE_API },
  worked: {
    source: UNUSED_JAVASCRIPT,
    pythonSource: lweSolution,
    title: 'Try every secret and allow small errors',
    prediction:
      'You should win every game: 100% success. The program can test all 103,823 secrets, and the secret that was used to make b always fits.',
    explanation:
      'Each of the three numbers has 47 possible values, so there are 47 × 47 × 47 = 103,823 secrets. The program returns the first one that leaves an error from -2 to 2 in all five rows. A wrong secret passes one row with probability 5/47, so the first row already removes about nine of ten secrets. A program that ignores the errors finds nothing: no secret solves all five equations exactly. (A game in which one does is drawn again.) A program that solves only the first three equations exactly does find a secret, but this secret fits all five rows in only about 1 game in 50. When several secrets fit, no program can know which one was used to make b. There is also a faster way. Guess the errors in three rows instead of the secret. That is only 5 × 5 × 5 = 125 guesses, and each guess leaves three exact equations for s. This lab has no repaired version of LWE, because the only weakness here is the small size. Every further number in the secret makes the complete search 47 times longer. Real standards use far more secret numbers and equations.',
  },
  createGame: () => createShortVectorChallenge('lwe'),
}

const RETURN_TYPE =
  'In this lab, <code>recover(oracle)</code> returns a list of whole numbers: five for SIS, for example <code>return [1, 0, -2, 0, 3]</code>, and three for LWE, for example <code>return [7, 0, 31]</code>.'

export function mountLatticeChallenge(panel: HTMLElement): StudentWorkspace {
  panel.classList.add('student-workspace')
  return mountStudentWorkspace(panel, {
    exercises: [sis, lwe],
    kind: 'Recover',
    level: 'Advanced',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Write programs that solve fresh SIS and LWE problems.',
    intro:
      'In Exhibit 4 you typed an answer and the page checked it. Now you write a program that finds the answer, and you measure how often it works. SIS asks for a short vector that turns every equation into 0. LWE asks for a secret that fits equations with small errors. The problems are as small as in Exhibit 4, so a computer can solve each one quickly.',
    rules:
      'Every game draws new random numbers, and every game can be won. SIS: you win when z solves every equation, is not the zero vector, and has only numbers from -3 to 3. LWE: you win when your secret leaves an error from -2 to 2 in every equation. If a game has several answers, each of them wins. An exception in your program, an answer of the wrong form or a timeout stops the run. It is never counted as a win.',
    runtimeHint:
      'Every game starts your program again from the beginning, with new numbers. Your Python runs inside this page, in a separate worker. A program that needs more than 4 seconds for one game is stopped, and the next run starts clean.',
    traceHint:
      'This shows what your program received and how its answer was judged. The rows of A are written one after another.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Work out how many different answers there are in each exercise: five numbers from -3 to 3, and three numbers from 0 to 46.',
        'Run both starters without changing them. Explain why the zero vector solves every SIS equation and why it does not count.',
        'Write both programs. Compare your measured success with your prediction.',
        'Press "Step one" to run the LWE program for a single game, several times. Read how many secrets fit. Explain why no program can know which of them was used to make b.',
        'Suppose the LWE secret had 256 numbers from 0 to 46. Work out how many digits the number of possible secrets has, and explain why your program could never test them all.',
      ],
      handIn: 'Hand in your two programs, the exported results, and your answers to steps 1, 4 and 5.',
    },
    defaultTrials: 10,
    maxTrials: 20,
    pythonKit: { href: 'lattice-gentle-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'lattice-gentle-challenge.json',
    onMount: (mounted) => {
      // The shared quick reference says that recover() returns bytes. In this lab it returns a list of numbers.
      for (const item of mounted.querySelectorAll('#student-python-reference li')) {
        const text = item.textContent ?? ''
        if (text.includes('recover returns bytes')) item.innerHTML = RETURN_TYPE
        else if (text.includes('byte format on the card')) item.remove()
      }
      // The printed text and the section around it share one name. Give the inner box its own.
      const printed = mounted.querySelector('#student-output')
      printed?.removeAttribute('aria-labelledby')
      printed?.setAttribute('aria-label', 'Printed text')
    },
  })
}
