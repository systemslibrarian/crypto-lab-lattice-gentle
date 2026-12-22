/**
 * Challenge game: solve fresh SIS and LWE instances with the page's own toy sizes.
 *
 * Every game draws a new random matrix. The sizes come from the two worked examples of
 * Exhibit 4, and the lab's own functions make the arithmetic and judge the answer:
 * `checkSIS` and `checkLWE`. The lab's exhaustive searches make sure that every game can
 * be solved, and they count the answers that would win. Nothing here repeats their rules.
 */
import {
  createBudgetedGame,
  type KitJudgement,
  type StudentGame,
  type WireValue,
} from 'crypto-lab-hidden-bit/experiments'

import { LWE_EXAMPLE, allLWESolutions, checkLWE, type LWEInstance } from '../fq/lwe'
import { SIS_EXAMPLE, allSISSolutions, checkSIS, type SISInstance } from '../fq/sis'
import { matVec, mod } from '../fq/zq'
import { cryptoRand, type Rand } from '../random'

export type Problem = 'sis' | 'lwe'

/** `oracle.info()` is free and always returns the same values within one game. */
export const INFO_LIMIT = 8

export interface SISRound {
  readonly instance: SISInstance
  /** How many vectors win this game. */
  readonly answers: number
}

export interface LWERound {
  readonly instance: LWEInstance
  /** The secret that was used to make b. */
  readonly secret: readonly number[]
  /** How many secrets win this game, the one above included. */
  readonly answers: number
}

const randomVector = (length: number, q: number, rand: Rand): number[] =>
  Array.from({ length }, () => rand(q))

const randomMatrix = (rows: number, columns: number, q: number, rand: Rand): number[][] =>
  Array.from({ length: rows }, () => randomVector(columns, q, rand))

/** A new random matrix that has at least one short vector to find. */
export function drawSIS(rand: Rand = cryptoRand): SISRound {
  const { n, m, q } = SIS_EXAMPLE
  for (;;) {
    const instance = { ...SIS_EXAMPLE, A: randomMatrix(n, m, q, rand) }
    const answers = allSISSolutions(instance).length
    if (answers > 0) return { instance, answers }
  }
}

/** A new matrix, a new secret and new small errors. No secret fits this game without an error. */
export function drawLWE(rand: Rand = cryptoRand): LWERound {
  const { m, n, q, B } = LWE_EXAMPLE
  for (;;) {
    const A = randomMatrix(m, n, q, rand)
    const secret = randomVector(n, q, rand)
    const errors = randomVector(m, 2 * B + 1, rand).map((value) => value - B)
    const b = matVec(A, secret, q).map((value, row) => mod(value + errors[row], q))
    const instance = { ...LWE_EXAMPLE, A, b }
    const solutions = allLWESolutions(instance)
    if (solutions.every(({ e }) => e.some((error) => error !== 0))) {
      return { instance, secret, answers: solutions.length }
    }
  }
}

export interface SISEvaluation {
  /** Every row of A·z is 0 modulo q. */
  readonly solvesEquations: boolean
  /** At least one number of z is not 0. */
  readonly isNonzero: boolean
  /** Every number of z is from -B to B. */
  readonly isShort: boolean
  readonly won: boolean
  readonly Az: readonly number[]
}

/** Judge one vector with the lab's own check and state each win condition separately. */
export function evaluateSIS(z: readonly number[], instance: SISInstance): SISEvaluation {
  const check = checkSIS(instance, z)
  const solvesEquations = check.isZeroVector
  const isNonzero = check.isNonzero
  const isShort = check.isShort
  return { solvesEquations, isNonzero, isShort, won: solvesEquations && isNonzero && isShort, Az: check.Az }
}

export interface LWEEvaluation {
  /** Every difference b - A·s is from -B to B. */
  readonly fits: boolean
  readonly won: boolean
  /** b - A·s in each row, as a number near zero. */
  readonly errors: readonly number[]
}

/** Judge one secret with the lab's own check. Any secret that fits wins, as in Exhibit 4. */
export function evaluateLWE(s: readonly number[], instance: LWEInstance): LWEEvaluation {
  const check = checkLWE(instance, s)
  return { fits: check.ok, won: check.ok, errors: check.e }
}

export interface Explanation {
  readonly title: string
  readonly detail: string
}

/** Say what happened in plain words, naming the first condition that failed. */
export function explainSIS(z: readonly number[], result: SISEvaluation, round: SISRound): Explanation {
  const { q, B } = round.instance
  if (!result.solvesEquations) {
    const row = result.Az.findIndex((value) => value !== 0)
    return {
      title: 'The equations do not hold',
      detail: `Row ${row + 1} of A·z is ${result.Az[row]} modulo ${q}. Every row must be 0.`,
    }
  }
  if (!result.isNonzero) {
    return {
      title: 'The zero vector does not count',
      detail: 'It solves these equations for every matrix. At least one number in z must be different from 0.',
    }
  }
  if (!result.isShort) {
    const long = z.find((value) => Math.abs(value) > B)
    return {
      title: 'The vector is too long',
      detail: `The equations hold, but z contains ${long}. Every number must be from -${B} to ${B}.`,
    }
  }
  return {
    title: 'Short vector found',
    detail: `Every row of A·z is 0 modulo ${q}, and every number in z is from -${B} to ${B}. ${round.answers} vectors win this game.`,
  }
}

/** Say what happened in plain words, naming the first row that does not fit. */
export function explainLWE(s: readonly number[], result: LWEEvaluation, round: LWERound): Explanation {
  const { B } = round.instance
  if (!result.fits) {
    const row = result.errors.findIndex((error) => Math.abs(error) > B)
    return {
      title: 'This secret does not fit',
      detail: `The error in row ${row + 1} is ${result.errors[row]}. Every error must be from -${B} to ${B}.`,
    }
  }
  const own = s.every((value, index) => value === round.secret[index])
  return {
    title: 'This secret fits every row',
    detail: `Every error is from -${B} to ${B}. ${
      round.answers === 1
        ? 'No other secret fits this game.'
        : `${round.answers} secrets fit this game, and yours is ${own ? '' : 'not '}the one that was used to make b.`
    }`,
  }
}

const EXAMPLES: Readonly<Record<Problem, string>> = {
  sis: 'a list of 5 whole numbers, for example [1, 0, -2, 0, 3]',
  lwe: 'a list of 3 whole numbers, for example [7, 0, 31]',
}

/** Check the shape of the answer. A wrong shape ends the game as an error, never as a loss. */
export function readAnswer(raw: unknown, problem: Problem): number[] {
  const length = problem === 'sis' ? SIS_EXAMPLE.m : LWE_EXAMPLE.n
  if (!Array.isArray(raw)) throw new Error(`recover(oracle) must return ${EXAMPLES[problem]}.`)
  if (raw.length !== length) {
    throw new Error(`recover(oracle) must return ${EXAMPLES[problem]}. Your list has ${raw.length} items.`)
  }
  const wrong = raw.findIndex((value) => !Number.isSafeInteger(value))
  if (wrong >= 0) {
    throw new Error(`recover(oracle) must return ${EXAMPLES[problem]}. The item at index ${wrong} is not a whole number.`)
  }
  if (problem === 'lwe') {
    const outside = raw.findIndex((value: number) => value < 0 || value >= LWE_EXAMPLE.q)
    if (outside >= 0) {
      throw new Error(
        `Every number of the secret must be from 0 to ${LWE_EXAMPLE.q - 1}, but the item at index ${outside} is ${raw[outside]}. Use % ${LWE_EXAMPLE.q} to bring it into this range.`,
      )
    }
  }
  return raw as number[]
}

export interface ShortVectorOptions {
  /** Fixed games for tests. Real games always draw a new one. */
  readonly sis?: SISRound
  readonly lwe?: LWERound
}

/** One fresh game for the browser Challenge. */
export function createShortVectorChallenge(problem: Problem, options: ShortVectorOptions = {}): StudentGame<number[]> {
  const play = problem === 'sis' ? playSIS(options.sis ?? drawSIS()) : playLWE(options.lwe ?? drawLWE())
  return createBudgetedGame<number[]>({
    budget: 0,
    publicLimit: INFO_LIMIT,
    methods: {
      info: {
        counted: false,
        run(argument: unknown): WireValue {
          const empty = Array.isArray(argument) && argument.length === 0
          if (!empty) throw new Error('Call oracle.info() with nothing between the parentheses.')
          return play.info
        },
      },
    },
    parseResult: (raw) => readAnswer(raw, problem),
    judge: play.judge,
  })
}

interface Play {
  readonly info: WireValue
  readonly judge: (answer: number[]) => KitJudgement
}

function playSIS(round: SISRound): Play {
  const { A, q, B } = round.instance
  return {
    info: { A: A.map((row) => [...row]), q, bound: B },
    judge(z) {
      const result = evaluateSIS(z, round.instance)
      return {
        won: result.won,
        ...explainSIS(z, result, round),
        record: {
          exercise: 'sis',
          returned_vector: [...z],
          a_times_z: [...result.Az],
          solves_equations: result.solvesEquations,
          is_nonzero: result.isNonzero,
          is_short: result.isShort,
          winning_vectors: round.answers,
        },
      }
    },
  }
}

function playLWE(round: LWERound): Play {
  const { A, b, q, B } = round.instance
  return {
    info: { A: A.map((row) => [...row]), b: [...b], q, bound: B },
    judge(s) {
      const result = evaluateLWE(s, round.instance)
      return {
        won: result.won,
        ...explainLWE(s, result, round),
        record: {
          exercise: 'lwe',
          returned_secret: [...s],
          errors: [...result.errors],
          fits_every_row: result.fits,
          secret_used_to_make_b: [...round.secret],
          secrets_that_fit: round.answers,
        },
      }
    },
  }
}
