# Lattice Gentle

**SVP · LWE · SIS · A gentle walk to ML-KEM and ML-DSA** — a browser demo of the lattice foundations of post-quantum cryptography, built on Alfred Menezes' notes *"A gentle introduction to lattice-based cryptography"* ([eprint 2026/1098](https://eprint.iacr.org/2026/1098)) and the companion [cryptography101.ca](https://cryptography101.ca/kyber-dilithium/) Kyber/Dilithium course.

## What It Is

A lattice is the set of integer combinations of a few basis vectors. The same lattice has many bases, and the guiding intuition of lattice-based cryptography is one asymmetry: a **good basis** (short, nearly orthogonal vectors) makes the lattice's short and near vectors easy to find, while a **bad basis** of the *identical* lattice hides them. Hold the intuition loosely: the standardized schemes never hand honest users a secret good basis — their secrets are *short vectors* inside noisy modular equations, and their security is connected to high-dimensional lattice problems through the MLWE/MSIS formulations and security reductions, not a literal basis trapdoor. This demo walks that idea from a draggable 2D picture (SVP, CVP, Babai rounding) through the reduction algorithms that repair bases (Gauss, LLL with the Lovász condition), to the problems cryptography actually ships — **LWE** and **SIS** over F_q — and finally to **toy-Kyber (ML-KEM)** and **toy-Dilithium (ML-DSA)**, run end to end at the teaching notes' exact toy parameters (q=137 and q=16417, n=4). In the **Challenge**, students write their own Python programs that solve fresh SIS and LWE instances, and they measure how often the programs work.

Everything is computed live in the browser: exact integer lattice arithmetic, an instrumented Gauss and LLL reduction, real F_q and R_q = Z_q[x]/(x⁴+1) algebra, SHA-256 via WebCrypto, real Fiat–Shamir-with-aborts rejection sampling, and a KEM decapsulation with FIPS 203-style implicit rejection after input checks. Fresh-randomness experiments run from a visible seed so any interesting case can be reproduced and shared. Every worked example from the notes and slides runs as a regression test in CI.

**Not production crypto** — a teaching demo. n = 4 offers no security (16 possible Kyber plaintexts), SHA-256 stands in for SHAKE, and 2D lattice problems are easy by design; the demo shows *why* the hardness assumptions have the shape they have, not that they hold.

## Guided and Reference Modes

The page opens in **Guided** mode: a ten-second prediction experiment sits in the first viewport (which basis decodes the target better? — answered by live arithmetic, verified against exhaustive search), and a progress rail walks one exhibit at a time — *Basis → SVP/CVP → Reduce → LWE & SIS → Schemes → Check* — with prev/next navigation and focus moved to each step's heading. **Reference** mode is the original all-on-one-page view for instructors and returning readers; the choice persists. The final *Check* step is a five-question exit check that tests **transfer, not recall**: lattice invariants under change of basis, what the real ML-KEM secret is (never a good basis), LWE-vs-SIS geometry, implicit rejection, and where hardness actually lives.

The Challenge panel stands below the exhibits and stays visible in every step and in both modes.

Deep links open any exhibit directly (`#exhibit-1` … `#exhibit-5`, `#exit-check`) or the Challenge (`#challenge`), and `?kseed=…&dseed=…` restores seeded experiment state in either mode — the "Copy experiment link" button emits both.

## Exhibits

1. **One lattice, many bases** — drag the basis vectors of the lattice from Example 2.24 of the notes (or type coordinates); exact integer arithmetic proves whether your basis still generates the same lattice, and Babai rounding decodes a draggable target point — the Closest Vector Problem, with the true closest vector found by exhaustive search for comparison. Presets replay the notes' good/bad basis pairs (Ex 2.7/2.8 and 2.24).
2. **Good basis, bad basis** — the Shortest Vector Problem: toggle between the two bases of Examples 2.7/2.8 and watch the highlighted shortest vector (found by brute force, never asserted) stay put while its visibility collapses.
3. **Gauss and LLL, step by step** — a real instrumented reduction: Gauss's algorithm on Examples 9.11 and 9.12 (watch ‖v‖² fall from 1.3×10¹⁰ to 6×10⁵), and full LLL on the 4D basis of Example 9.21 — every size-reduction, every Lovász check, every swap, replayed from the actual trace.
4. **LWE and SIS over F_q** — the notes’ v1.1 Example 4.3 (LWE: m=5, n=3, q=47) and Example 3.2 (SIS: n=3, m=5, q=13). All three published LWE candidates meet the error bound. In the SIS example, the modular kernel has 169 elements and four nonzero vectors meet the coordinate bound. Type candidate solutions; both sides of every equation are computed and compared element by element, with independent accept/reject conditions reported independently.
5. **toy-Kyber and toy-Dilithium** — the slides' worked examples reproduced digit for digit, plus seeded fresh modes: encrypt/decrypt with a live noise-budget meter (q/4 is a sufficient correctness bound in the lesson; compare the actual decoded bits as the error changes), a Fujisaki–Okamoto KEM whose decapsulation models FIPS 203 implicit rejection (when a correctly sized ciphertext fails the internal comparison, decapsulation selects the fallback key), and Dilithium signing with visible rejection sampling and three tamper controls whose verdicts come from the toy verifier. Each panel opens with a table of major differences from FIPS 203 or FIPS 204.
6. **Challenge** — write a Python program in the page that finds short SIS vectors and fitting LWE secrets in fresh games. See the next section.

## Challenge: Solve SIS and LWE in Python

The [Challenge panel](https://systemslibrarian.github.io/crypto-lab-lattice-gentle/#challenge) lets
students write and run Python in the page. It has two exercises with the sizes of Exhibit 4.

| Exercise | What the program receives | What it must return |
| --- | --- | --- |
| SIS: find a short vector | a random 3 × 5 matrix `A` modulo 13 and the bound 3 | a list of 5 whole numbers: the vector z |
| LWE: find a secret behind noisy equations | a random 5 × 3 matrix `A`, `b = A·s + e` modulo 47 and the bound 2 | a list of 3 whole numbers from 0 to 46: the secret s |

Every game draws new random numbers. A SIS game is won only when all of these are true:

1. Every row of A·z is 0 modulo 13.
2. At least one number in z is different from 0.
3. Every number in z is from -3 to 3.

An LWE game is won when the returned secret leaves an error b - A·s from -2 to 2 in every row. In about
3 of 4 games more than one secret fits, and each of them wins.

Every game can be won. A SIS matrix without a short vector is drawn again (about 1 in 750). An LWE game
in which some secret fits without any error is also drawn again (fewer than 1 in 1,000).

| Program | SIS | LWE |
| --- | --- | --- |
| Worked solution: try all 16,807 short vectors, or all 103,823 secrets | wins every game | wins every game |
| Starter | wins none: it returns the zero vector | returns three zeros, which fit 1 game in 43,000 |
| Solution without its key idea | wins none: without "short" it finds (0, 0, 0, 0, 13), which solves every matrix | finds nothing: without "error" no secret solves all five equations |
| Linear algebra without a search | wins about 1 game in 6: it returns the first vector that solves the equations, written with numbers from -6 to 6 | wins about 1 game in 50: it solves the first three equations exactly |
| One random guess | a nonzero vector from -3 to 3 solves about 1 game in 2,200 | a secret fits about 1 game in 43,000 |

An exception, an answer of the wrong form or a timeout stops the run as an error and is never counted
as a win. This lab has no repaired version of SIS or LWE: the weakness is the small size, and the
result says nothing about the sizes in real standards.

The answers are judged by `checkSIS` and `checkLWE` in `src/fq/`, the same functions that Exhibit 4
uses. The rules of the game are in `src/challenge/short-vectors.ts`. Python runs in the browser with
Pyodide, which is served from this site and is loaded only after the first run.

**Python kit.** The panel links to `lattice-gentle-python-kit.zip`, which plays the same games on
your own computer. It needs Python 3.10 or newer and nothing else. Its source is in
[`python/`](python/), with its own [README](python/README.md).

## When to Use It

- You've heard "Kyber is lattice-based" and want that phrase to mean something concrete.
- You're reading eprint 2026/1098 or taking the cryptography101.ca course and want the worked examples interactive.
- You teach a cryptography course and need a picture of SVP/CVP/LLL that is honest about what's real.
- **Do NOT use it** as a cryptographic implementation of anything — the parameters are toys, the hash is a stand-in, and none of this code is constant-time or side-channel hardened.

## Live Demo

**<https://systemslibrarian.github.io/crypto-lab-lattice-gentle/>**

Drag basis vectors and the CVP target, step the reductions, type LWE/SIS candidates, flip message bits, crank the Kyber noise past the q/4 ceiling, sign messages, and tamper with signatures — every accept/reject decision is made by the genuine arithmetic.

## What Can Go Wrong

- **Kyber decryption failure**: the error polynomial eᵀr + e₂ − sᵀe₁ must stay under q/4 in every coefficient; the demo's noise slider lets you cross the ceiling and watch bits flip. Real ML-KEM chooses parameters so this probability is cryptographically negligible.
- **Decapsulation input checks.** FIPS 203 §7.3 requires external checks, including ciphertext length. For a ciphertext that passes those checks but fails the internal re-encryption comparison, Algorithm 18 selects a fallback derived from the secret and received ciphertext. The toy illustrates that internal selection. [FIPS 203](https://doi.org/10.6028/NIST.FIPS.203)
- **Dilithium leakage without aborts**: publishing z = y + c·s₁ when ‖z‖∞ is too large leaks s₁'s distribution; the rejection-sampling loop (visible in Exhibit 5) is the fix, not an optimization.
- **Trusting a basis**: Exhibit 1 shows the same lattice looking trivial or hopeless depending on the basis — "given a basis" is doing enormous work in every lattice hardness statement.
- **Toy-size intuition**: everything here is brute-forceable; hardness only emerges in dimensions in the hundreds.

## Real-World Usage

- **ML-KEM (FIPS 203)** — key establishment in TLS (Chrome/Cloudflare X25519MLKEM768) and AWS KMS hybrid TLS. Signal's [PQXDH](https://signal.org/docs/specifications/pqxdh/) and Apple's [iMessage PQ3](https://security.apple.com/blog/imessage-pq3/) are the same lattice lineage, but their published designs name pre-standard CRYSTALS-Kyber — PQXDH gives CRYSTALS-KYBER-1024 as its example, PQ3 uses Kyber-1024 public keys and Kyber-768 for rekeying — not final FIPS 203 ML-KEM.
- **ML-DSA (FIPS 204)** — the lattice signature of NSA's CNSA 2.0 suite; certificate and firmware signing migrations in progress.
- Both stand on MLWE/MSIS — the module versions of the LWE and SIS problems in Exhibit 4, which connect to the geometry in Exhibits 1–3 through q-ary lattices. SIS asks for any nonzero vector within its bound. The tiny LWE panel admits several nearby solutions. [Worked classroom examples](https://crypto-lab.systemslibrarian.dev/learn/student-corrections/#lattice-gentle)

**Standards reviewed 15 November 2026:** the PQXDH specification (Revision 3, last updated 2024-01-23) defines `pqkem` with the example "Crystals-Kyber-1024" and never mentions ML-KEM; Apple's PQ3 announcement (21 February 2024) specifies "a post-quantum Kyber-1024 key encapsulation public key" and a rekeying KEM "instantiated with Kyber-768". Both protocols were previously listed above as ML-KEM deployments.

## How to Run Locally

```bash
npm ci
npm run dev        # dev server
npm test           # Python kit tests, then unit tests including worked-example checks
npm run build      # typecheck + production build
npm run test:a11y  # axe (both themes + guided shell), keyboard-only workflows,
                   # forced-colors/reduced-motion, overflow + first-viewport,
                   # the Python Challenge (port 4390)
npm run test:challenge-mutations  # proves that the Challenge tests notice a broken rule
```

## Build & Verify

- **Vitest unit tests**, colocated in `src/**/*.test.ts`, all passing — round-trips, fail-closed rejections, implicit-rejection behavior (fallback key determinism and separation from the real key), property checks (Gauss output attains λ₁ against brute force; LLL output verified LLL-reduced), and exhaustive solution counts for the LWE/SIS instances.
- **32 worked-example KATs** (regression tests against the teaching sources, not official FIPS/ACVP vectors) replaying examples verbatim from eprint 2026/1098 v1.1 (2D bases, CVP rounding, Gauss 9.11/9.12, Gram–Schmidt 9.6, LLL 9.21, SIS 3.2, LWE 4.3) and the cryptography101.ca slides, August 2024 (R_q arithmetic, MLWE q=541, toy-Kyber pp. 50–51, toy-Dilithium pp. 106–109).
- **15 unit tests for the Challenge** in `src/challenge/short-vectors.test.ts` and **11 tests for the Python kit**, which has its own separate Python version of both games. `python/fixtures/short-vectors.json` holds the instances, answers and error messages that the page and the kit must both reproduce. The solutions in it were calculated with numpy, not with this lab's code.
- **54 deliberate mistakes** in the rules of the Challenge, applied one at a time. Each one changes the production build and makes a named test fail. The measured hashes are in `mutation-evidence-challenge.json`.
- **Browser tests for the Challenge** in `e2e/challenge.spec.ts` run real Python in the page: both starters, both solutions, both solutions without their key idea, and the errors that a student can cause.
- **Accessibility gate**: `@axe-core/playwright` scans the production build in **both themes** with every exhibit driven into its post-interaction states (including failure, tamper, and implicit-rejection states, and a finished and a stopped Challenge run), plus a separate scan of the guided-mode shell; zero WCAG 2.1 A/AA violations. Also enforced: no horizontal overflow at 320/360/390/768 px and a 200% zoom equivalent (guided *and* reference views), the first experiment fitting a 390×844 first viewport, and **keyboard-only** completion of the guided walkthrough (with focus management asserted), Exhibit 1 editing, and the exit check — alongside forced-colors and reduced-motion runs. Axe coverage is automated; announcement quality is additionally addressed by giving each panel a single concise live region instead of announcing whole tables.
- **Deploy**: GitHub Actions → Pages; unit tests, typecheck, build, and the a11y gate all block a broken deploy.

### Manual checks still open

Two audit items cannot be automated and remain deliberately open:

- **Screen-reader pass**: one manual NVDA walkthrough of each exhibit's primary workflow (automated checks assert concise live regions and keyboard operability, not announcement *quality*).
- **Learner outcome study**: the exit check defines the five measurable outcomes; a usability session with representative novice learners (target: ≥80% first-try transfer without instructor help) has not been run.

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Original LLL lattice-reduction paper.** Arjen K. Lenstra, Hendrik W. Lenstra Jr. and László Lovász. Factoring Polynomials with Rational Coefficients. Mathematische Annalen 261(4), 1982. [doi:10.1007/BF01457454](https://doi.org/10.1007/BF01457454). The paper that introduced the basis-reduction algorithm now called LLL, as a step towards factoring polynomials with rational coefficients in polynomial time; Exhibit 3 runs this algorithm on the 4D basis of Example 9.21, with every size reduction, Lovász check and swap shown.
- **Original Learning With Errors paper.** Oded Regev. On Lattices, Learning with Errors, Random Linear Codes, and Cryptography. Journal of the ACM 56(6), 2009. [doi:10.1145/1568318.1568324](https://doi.org/10.1145/1568318.1568324). Introduces the learning problem now called LWE, gives a quantum reduction from worst-case lattice problems such as GapSVP and SIVP to it, and builds a public-key cryptosystem on it: the problem that Exhibit 4 and the LWE exercise of the Challenge pose at toy size.
- **Concrete cost of the attacks on LWE.** Martin R. Albrecht, Rachel Player and Sam Scott. On the Concrete Hardness of Learning with Errors. Journal of Mathematical Cryptology 9(3), 2015. [doi:10.1515/jmc-2015-0016](https://doi.org/10.1515/jmc-2015-0016). Collects the published algorithms for solving LWE, reviews the lattice reduction step that several of them need, and estimates the resources each one takes for concrete parameters: the Challenge's programs search all secrets of a toy instance, and this survey shows how the cost of solving LWE grows as the parameters grow.
- **Standardized KEM example.** National Institute of Standards and Technology (US). Module-lattice-based key-encapsulation mechanism standard. FIPS 203, National Institute of Standards and Technology (U.S.), 2024. [doi:10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203). The ML-KEM standard for comparison with the guide’s simplified examples.
- **Decryption-failure attacks on lattice schemes.** Jan-Pieter D'Anvers, Qian Guo, Thomas Johansson, Alexander Nilsson, Frederik Vercauteren and Ingrid Verbauwhede. Decryption Failure Attacks on IND-CCA Secure Lattice-Based Schemes. Public-Key Cryptography (PKC), 2019. [doi:10.1007/978-3-030-17259-6_19](https://doi.org/10.1007/978-3-030-17259-6_19). Turns decryption failures into key-recovery attacks on lattice-based schemes that are secure against chosen-ciphertext attacks: one reason real ML-KEM keeps the failure probability negligible, while the noise slider of Exhibit 5 lets you push the error past q/4 and watch decrypted bits flip.
- **Standardized signature example.** National Institute of Standards and Technology (US). Module-lattice-based digital signature standard. 2024. [doi:10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204). The ML-DSA standard for the signature comparison.
- **Key recovery from leaky lattice signatures.** Phong Q. Nguyen and Oded Regev. Learning a Parallelepiped: Cryptanalysis of GGH and NTRU Signatures. Advances in Cryptology (EUROCRYPT), 2006. [doi:10.1007/11761679_17](https://doi.org/10.1007/11761679_17). Cryptanalysis of the GGH and NTRU lattice signature schemes that recovers the secret key from signatures, a classic case of signatures that leak the key; the rejection-sampling loop of toy-Dilithium in Exhibit 5 is there so that published signatures do not leak the distribution of s₁.
- **SHA-3 and SHAKE functions.** National Institute of Standards and Technology (US). SHA-3 Standard: Permutation-Based Hash and Extendable-Output Functions. FIPS 202, 2015. [doi:10.6028/NIST.FIPS.202](https://doi.org/10.6028/NIST.FIPS.202). The hash and extendable-output function standard used by the standardized constructions.

<!-- END GENERATED FURTHER READING -->

The page and this list share `src/reading.json`. Run `npm run reading:write` in the application directory after editing it; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Kyber Vault](https://systemslibrarian.github.io/crypto-lab-kyber-vault/)
- [Dilithium Seal](https://systemslibrarian.github.io/crypto-lab-dilithium-seal/)
- [Nonce Lattice](https://systemslibrarian.github.io/crypto-lab-nonce-lattice/)
- [LWE Hints](https://systemslibrarian.github.io/crypto-lab-lwe-hints/)
- [PQ Families](https://systemslibrarian.github.io/crypto-lab-pq-families/)

<!-- END GENERATED RELATED DEMOS -->
