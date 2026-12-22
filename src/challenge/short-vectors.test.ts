/**
 * The rules of the Challenge game. The expected values in the fixture were made with numpy,
 * not with this lab's code, and the Python kit has to reproduce the same file.
 */
import { readFileSync } from 'node:fs'
import type { StudentGame } from 'crypto-lab-hidden-bit/experiments'
import { describe, expect, it } from 'vitest'

import { LWE_EXAMPLE, allLWESolutions, checkLWE } from '../fq/lwe'
import { SIS_EXAMPLE, allSISSolutions, checkSIS } from '../fq/sis'
import type { Rand } from '../random'
import {
  INFO_LIMIT,
  createShortVectorChallenge,
  drawLWE,
  drawSIS,
  evaluateLWE,
  evaluateSIS,
  explainLWE,
  explainSIS,
  readAnswer,
  type LWERound,
  type Problem,
  type SISRound,
} from './short-vectors'

interface Decision {
  answer: number[]
  won: boolean
  title: string
  detail: string
}
interface Refusal {
  answer: unknown
  error: string
}
type Matrix = number[][]

const fixture = JSON.parse(
  readFileSync(new URL('../../python/fixtures/short-vectors.json', import.meta.url), 'utf8'),
) as {
  sis: {
    n: number; m: number; q: number; bound: number
    cases: { name: string; A: Matrix; solutions: number[][] }[]
    unsolvable: Matrix
    answers_to_example: Decision[]
    refused: Refusal[]
  }
  lwe: {
    m: number; n: number; q: number; bound: number
    cases: { name: string; A: Matrix; b: number[]; solutions: { s: number[]; e: number[] }[] }[]
    exact: { A: Matrix; secret: number[]; b: number[] }
    secret_of_example: number[]
    answers_to_example: Decision[]
    refused: Refusal[]
  }
}

/** The two worked examples of Exhibit 4, played as games. */
const SIS_ROUND: SISRound = { instance: SIS_EXAMPLE, answers: 4 }
const LWE_ROUND: LWERound = { instance: LWE_EXAMPLE, secret: fixture.lwe.secret_of_example, answers: 3 }
const EXAMPLES = { sis: SIS_ROUND, lwe: LWE_ROUND }

type Info = { A: Matrix; b?: number[]; q: number; bound: number }
const info = async (game: StudentGame<number[]>): Promise<Info> => (await game.oracles.info([])) as unknown as Info
const play = async (game: StudentGame<number[]>, answer: unknown) => game.finish(game.parseResult(answer))

/** All lists of `length` numbers from the choices, in order. */
function* candidates(choices: readonly number[], length: number): Generator<number[]> {
  if (length === 0) yield []
  else for (const rest of candidates(choices, length - 1)) for (const last of choices) yield [...rest, last]
}
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, index) => from + index)

/** The two worked solutions, written again with the lab's own checks. */
const search = (given: Info, choices: readonly number[], allowed = given.bound): number[] => {
  const { A, b, q } = given
  for (const answer of candidates(choices, A[0].length)) {
    if (b === undefined) {
      if (checkSIS({ n: 3, m: 5, q, B: allowed, A }, answer).isZeroVector && answer.some((x) => x !== 0)) return answer
    } else if (checkLWE({ m: 5, n: 3, q, B: allowed, A, b }, answer).ok) return answer
  }
  return A[0].map(() => 0)
}

/** Random numbers that a test chooses, in the order in which the game asks for them. `asked` keeps the range of each one. */
const scripted = (values: readonly number[], asked: number[] = []): Rand => {
  let next = 0
  return (bound) => {
    asked.push(bound)
    const value = values[next++]
    if (value === undefined || value >= bound) throw new Error(`no scripted value ${next} below ${bound}`)
    return value
  }
}

// Each complete LWE search checks 103,823 secrets, so a busy computer gets more time.
describe('Short vector Challenge', { timeout: 60_000 }, () => {
  it('pins the free info calls, the toy sizes and the values each exercise discloses', async () => {
    expect(INFO_LIMIT).toBe(8)
    const sis = await info(createShortVectorChallenge('sis', EXAMPLES))
    const lwe = await info(createShortVectorChallenge('lwe', EXAMPLES))
    expect(sis).toEqual({ A: fixture.sis.cases[0].A, q: 13, bound: 3 })
    expect(lwe).toEqual({ A: fixture.lwe.cases[0].A, b: fixture.lwe.cases[0].b, q: 47, bound: 2 })
    const { n, m, q, bound } = fixture.sis
    expect(SIS_EXAMPLE).toMatchObject({ n, m, q, B: bound })
    expect(LWE_EXAMPLE).toMatchObject({ m: fixture.lwe.m, n: fixture.lwe.n, q: fixture.lwe.q, B: fixture.lwe.bound })
  })

  it('finds the same solutions as the independent numpy search', () => {
    for (const { name, A, solutions } of fixture.sis.cases) {
      expect(allSISSolutions({ ...SIS_EXAMPLE, A }), name).toEqual(solutions)
      for (const z of solutions) expect(evaluateSIS(z, { ...SIS_EXAMPLE, A }).won, name).toBe(true)
    }
    for (const { name, A, b, solutions } of fixture.lwe.cases) {
      expect(allLWESolutions({ ...LWE_EXAMPLE, A, b }), name).toEqual(solutions)
      for (const { s, e } of solutions) {
        expect(evaluateLWE(s, { ...LWE_EXAMPLE, A, b }), name).toEqual({ fits: true, won: true, errors: e })
      }
    }
    expect(allSISSolutions({ ...SIS_EXAMPLE, A: fixture.sis.unsolvable })).toEqual([])
  })

  it('gives every answer in the fixture the expected decision, title and explanation', async () => {
    for (const problem of ['sis', 'lwe'] as const) {
      for (const { answer, won, title, detail } of fixture[problem].answers_to_example) {
        const outcome = await play(createShortVectorChallenge(problem, EXAMPLES), answer)
        expect({ won: outcome.won, title: outcome.title, detail: outcome.detail }).toEqual({ won, title, detail })
      }
    }
  })

  it('is won by the full search in fresh games and never by a search that forgets short or error', async () => {
    const choices: Record<Problem, number[]> = { sis: range(-3, 3), lwe: range(0, 46) }
    for (const problem of ['sis', 'lwe'] as const) {
      for (let trial = 0; trial < 3; trial += 1) {
        const game = createShortVectorChallenge(problem)
        expect(await play(game, search(await info(game), choices[problem]))).toMatchObject({ won: true })
      }
    }
    // Without "short": 13 is 0 modulo 13, so (0, 0, 0, 0, 13) solves every matrix, and it is always too long.
    const long = createShortVectorChallenge('sis')
    const found = search(await info(long), [0, 13])
    expect(found).toEqual([0, 0, 0, 0, 13])
    expect(await play(long, found)).toMatchObject({ won: false, title: 'The vector is too long' })
    // Without "error": no secret solves the five equations exactly, so this search ends with its default answer.
    const exact = createShortVectorChallenge('lwe', EXAMPLES)
    const nothing = search(await info(exact), choices.lwe, 0)
    expect(nothing).toEqual([0, 0, 0])
    expect(await play(exact, nothing)).toMatchObject({ won: false, title: 'This secret does not fit' })
  })

  it('draws a new SIS matrix for every game, always with a vector to find', () => {
    const rounds = Array.from({ length: 12 }, () => drawSIS())
    const texts = new Set(rounds.map(({ instance }) => JSON.stringify(instance.A)))
    expect(texts.size).toBe(rounds.length)
    const seen = new Set(rounds.flatMap(({ instance }) => instance.A.flat()))
    // 180 numbers: a value from 0 to 12 is missing with probability below 1 in 100,000.
    expect([...seen].sort((a, b) => a - b)).toEqual(range(0, 12))
    for (const { instance, answers } of rounds) {
      expect(answers).toBeGreaterThan(0)
      expect(answers).toBe(allSISSolutions(instance).length)
      expect(instance).toMatchObject({ n: 3, m: 5, q: 13, B: 3 })
      expect(instance.A.map((row) => row.length)).toEqual([5, 5, 5])
    }
  })

  it('draws a SIS matrix again when no short vector solves it', () => {
    const { unsolvable, cases } = fixture.sis
    const asked: number[] = []
    const round = drawSIS(scripted([...unsolvable.flat(), ...cases[1].A.flat()], asked))
    expect(round).toEqual({ instance: { ...SIS_EXAMPLE, A: cases[1].A }, answers: 10 })
    // Two matrices of 15 numbers, each from 0 to 12.
    expect(asked).toEqual(Array(30).fill(13))
  })

  it('draws a new matrix, a new secret and new errors for every LWE game', () => {
    const rounds = Array.from({ length: 6 }, () => drawLWE())
    const errors = rounds.map(({ instance, secret }) => checkLWE(instance, secret).e)
    for (const [index, { instance, secret, answers }] of rounds.entries()) {
      expect(answers).toBeGreaterThan(0)
      expect(instance).toMatchObject({ m: 5, n: 3, q: 47, B: 2 })
      expect(instance.A.map((row) => row.length)).toEqual([3, 3, 3, 3, 3])
      expect(evaluateLWE(secret, instance).won).toBe(true)
      expect(errors[index].some((error) => error !== 0)).toBe(true)
    }
    const different = (values: readonly unknown[]): number => new Set(values.map((value) => JSON.stringify(value))).size
    expect(different(rounds.map(({ instance }) => instance.A))).toBe(6)
    // Two of the six secrets, or two lists of errors, may be equal by chance. Six equal ones never happen.
    expect(different(rounds.map(({ secret }) => secret))).toBeGreaterThan(1)
    expect(different(errors)).toBeGreaterThan(1)
    // 30 errors: one sign is missing with probability below 1 in a million.
    expect(errors.flat().some((error) => error < 0)).toBe(true)
    expect(errors.flat().some((error) => error > 0)).toBe(true)
  })

  it('makes b from the secret and the errors, and draws again when a secret fits without errors', () => {
    const { cases, exact, secret_of_example: secret } = fixture.lwe
    const errors = cases[0].solutions[0].e
    const noErrors = [...exact.A.flat(), ...exact.secret, 2, 2, 2, 2, 2]
    const example = [...cases[0].A.flat(), ...secret, ...errors.map((error) => error + 2)]
    const round = drawLWE(scripted([...noErrors, ...example]))
    expect(round).toEqual({ instance: { ...LWE_EXAMPLE, A: cases[0].A, b: cases[0].b }, secret, answers: 3 })
    // With the secret (0, 0, 0), b is only the errors, written as numbers from 0 to 46.
    const asked: number[] = []
    const wrapped = drawLWE(scripted([...cases[0].A.flat(), 0, 0, 0, 0, 1, 3, 4, 1], asked))
    expect(wrapped.instance.b).toEqual([45, 46, 1, 2, 46])
    expect(wrapped.secret).toEqual([0, 0, 0])
    // 15 numbers of A and 3 of the secret, each from 0 to 46, then 5 errors out of -2, -1, 0, 1, 2.
    expect(asked).toEqual([...Array(18).fill(47), ...Array(5).fill(5)])
  })

  it('draws again when another secret, not the one that made b, fits without errors', () => {
    const { cases, secret_of_example: secret } = fixture.lwe
    // The last column is (1, 0, 0, 0, 1). With the errors (1, 0, 0, 0, 1), the secret (5, 6, 8) solves b exactly.
    const A = [27, 13, 1, 1, 46, 0, 16, 13, 0, 18, 16, 0, 22, 0, 1]
    const hidden = [...A, 5, 6, 7, 3, 2, 2, 2, 3]
    const example = [...cases[0].A.flat(), ...secret, ...cases[0].solutions[0].e.map((error) => error + 2)]
    expect(drawLWE(scripted([...hidden, ...example])).instance.A).toEqual(cases[0].A)
  })

  it('needs the equations, a nonzero vector and short numbers, each on its own', () => {
    const conditions = (z: number[]) => {
      const { solvesEquations, isNonzero, isShort, won } = evaluateSIS(z, SIS_EXAMPLE)
      return { solvesEquations, isNonzero, isShort, won }
    }
    const all = { solvesEquations: true, isNonzero: true, isShort: true, won: true }
    expect(conditions([2, -2, 0, 3, 0])).toEqual(all)
    expect(conditions([2, -2, 0, 3, 1])).toEqual({ ...all, solvesEquations: false, won: false })
    expect(conditions([0, 0, 0, 0, 0])).toEqual({ ...all, isNonzero: false, won: false })
    expect(conditions([2, 11, 0, 3, 0])).toEqual({ ...all, isShort: false, won: false })
    expect(conditions([4, -4, 0, 6, 0])).toEqual({ ...all, isShort: false, won: false })
  })

  it('needs an error from -2 to 2 in every row of the LWE game, and accepts every secret that fits', () => {
    for (const { s } of fixture.lwe.cases[0].solutions) expect(evaluateLWE(s, LWE_EXAMPLE).won).toBe(true)
    const fitting = evaluateLWE([2, 15, 12], LWE_EXAMPLE).errors
    for (let row = 0; row < 5; row += 1) {
      // Move one b so that only this row is one step too far away.
      const b = LWE_EXAMPLE.b.map((value, index) => (index === row ? (value + 3 - fitting[row]) % 47 : value))
      const moved = evaluateLWE([2, 15, 12], { ...LWE_EXAMPLE, b })
      expect(moved).toEqual({ fits: false, won: false, errors: fitting.map((e, index) => (index === row ? 3 : e)) })
    }
  })

  it('names the first thing that went wrong in plain words', () => {
    const sis = (z: number[]): string => {
      const { title, detail } = explainSIS(z, evaluateSIS(z, SIS_EXAMPLE), SIS_ROUND)
      return `${title}: ${detail}`
    }
    expect(sis([0, 0, 0, 0, 1])).toBe('The equations do not hold: Row 2 of A·z is 3 modulo 13. Every row must be 0.')
    expect(sis([0, 0, 0, 0, 0])).toContain('The zero vector does not count: It solves these equations for every matrix.')
    expect(sis([2, -2, 0, -10, 0])).toContain('The vector is too long: The equations hold, but z contains -10.')
    expect(sis([2, -2, 0, 3, 0])).toContain('Short vector found: Every row of A·z is 0 modulo 13')

    const lwe = (s: number[], round = LWE_ROUND): string => {
      const { title, detail } = explainLWE(s, evaluateLWE(s, round.instance), round)
      return `${title}: ${detail}`
    }
    expect(lwe([0, 16, 8])).toContain('This secret does not fit: The error in row 5 is 8.')
    expect(lwe([2, 15, 12])).toContain('3 secrets fit this game, and yours is the one that was used to make b.')
    expect(lwe([41, 33, 7])).toContain('3 secrets fit this game, and yours is not the one that was used to make b.')
    const [, , { A, b, solutions }] = fixture.lwe.cases
    const only: LWERound = { instance: { ...LWE_EXAMPLE, A, b }, secret: solutions[0].s, answers: 1 }
    expect(lwe(solutions[0].s, only)).toContain('This secret fits every row: Every error is from -2 to 2. No other secret fits this game.')
  })

  it('refuses every answer of the wrong shape with the words in the fixture', () => {
    for (const problem of ['sis', 'lwe'] as const) {
      for (const { answer, error } of fixture[problem].refused) {
        expect(() => readAnswer(answer, problem), JSON.stringify(answer)).toThrow(new Error(error))
      }
    }
    expect(() => readAnswer(new Uint8Array([2, 15, 12]), 'lwe')).toThrow(/must return a list of 3 whole numbers/)
    expect(() => readAnswer(null, 'sis')).toThrow(/must return a list of 5 whole numbers/)
    // Long vectors are answers, and they lose. Both ends of the range of a secret are allowed.
    expect(readAnswer([13, 0, 0, 0, -40], 'sis')).toEqual([13, 0, 0, 0, -40])
    expect(readAnswer([0, 46, 0], 'lwe')).toEqual([0, 46, 0])
  })

  it('stops the game on an argument to info() or too many calls', async () => {
    for (const problem of ['sis', 'lwe'] as const) {
      const game = createShortVectorChallenge(problem, EXAMPLES)
      expect(Object.keys(game.oracles)).toEqual(['info'])
      await expect(game.oracles.info('A')).rejects.toThrow('Call oracle.info() with nothing between the parentheses.')
      await expect(game.oracles.info([])).rejects.toThrow(/ended/)
      await expect(createShortVectorChallenge(problem, EXAMPLES).oracles.info(null)).rejects.toThrow(/nothing between/)

      const busy = createShortVectorChallenge(problem, EXAMPLES)
      const first = await info(busy)
      for (let call = 1; call < INFO_LIMIT; call += 1) expect(await info(busy)).toEqual(first)
      await expect(busy.oracles.info([])).rejects.toThrow(/at most 8 calls/)
    }
  })

  it('records the arithmetic and the number of winning answers with the result', async () => {
    const sis = await play(createShortVectorChallenge('sis', EXAMPLES), [1, 0, 0, 0, 0])
    expect(sis.record).toEqual({
      exercise: 'sis',
      returned_vector: [1, 0, 0, 0, 0],
      a_times_z: [10, 9, 7],
      solves_equations: false,
      is_nonzero: true,
      is_short: true,
      winning_vectors: 4,
    })
    const lwe = await play(createShortVectorChallenge('lwe', EXAMPLES), [19, 34, 12])
    expect(lwe.record).toEqual({
      exercise: 'lwe',
      returned_secret: [19, 34, 12],
      errors: [0, 2, 0, 1, 1],
      fits_every_row: true,
      secret_used_to_make_b: [2, 15, 12],
      secrets_that_fit: 3,
    })
  })
})
