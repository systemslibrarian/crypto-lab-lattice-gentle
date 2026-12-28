/**
 * Guided / Reference shell (GS-05). Guided mode walks the exhibits one step
 * at a time behind a progress rail — Basis → SVP/CVP → Reduce → LWE·SIS →
 * Schemes → Check — with prev/next navigation and managed focus. Reference
 * mode is the original all-on-one-page view for instructors and returning
 * readers. Deep links (#exhibit-N) open the owning step directly; the
 * ?kseed/?dseed query parameters keep restoring exhibit state in both modes.
 * The rail is the page's exhibit strip: one numbered link per step, then the
 * Challenge, which stands below the steps in both modes.
 */
import { h } from './dom'

export type Mode = 'guided' | 'reference'

/** What the page can ask of the guide once it is mounted. */
export interface Guide {
  /** The reading-mode buttons' own switch: presses the button, shows or hides the steps, remembers the choice. */
  setMode(next: Mode): void
}

interface Step {
  title: string // the step's short name in the exhibit strip
  label: string // the same step in the Back / Next buttons
  sections: string[] // section element ids, in DOM order
}

const STEPS: Step[] = [
  { title: 'Basis', label: '1 · Basis', sections: ['intro', 'exhibit-1'] },
  { title: 'SVP/CVP', label: '2 · SVP/CVP', sections: ['exhibit-2'] },
  { title: 'Reduce', label: '3 · Reduce', sections: ['exhibit-3'] },
  { title: 'LWE & SIS', label: '4 · LWE & SIS', sections: ['exhibit-4'] },
  { title: 'Schemes', label: '5 · Schemes', sections: ['exhibit-5'] },
  { title: 'Check', label: '6 · Check', sections: ['exit-check', 'honest'] },
]

/** A strip cell: a two-digit number that screen readers skip, then the title. */
function stripLink(id: string, href: string, n: number, title: string): HTMLAnchorElement {
  return h(
    'a',
    { class: 'exhibit-strip-item', id, href },
    h('span', { class: 'exhibit-strip-num', 'aria-hidden': 'true', text: String(n).padStart(2, '0') }),
    ` ${title}`,
  )
}

const MODE_KEY = 'lg-mode'

function stepOfSection(id: string): number {
  return STEPS.findIndex((s) => s.sections.includes(id))
}

export function mountGuide(barRoot: HTMLElement, navRoot: HTMLElement): Guide {
  const sections = new Map<string, HTMLElement>()
  for (const s of STEPS) {
    for (const id of s.sections) {
      const el = document.getElementById(id)
      if (el) sections.set(id, el)
    }
  }

  let mode: Mode = ((): Mode => {
    const saved = localStorage.getItem(MODE_KEY)
    return saved === 'reference' || saved === 'guided' ? saved : 'guided'
  })()
  let step = ((): number => {
    const fromHash = stepOfSection(location.hash.slice(1))
    return fromHash >= 0 ? fromHash : 0
  })()

  // --- mode toggle ---
  const guidedBtn = h('button', { id: 'mode-guided', type: 'button', text: 'Guided' })
  const referenceBtn = h('button', { id: 'mode-reference', type: 'button', text: 'Reference' })
  guidedBtn.addEventListener('click', () => setMode('guided'))
  referenceBtn.addEventListener('click', () => setMode('reference'))
  const modeGroup = h(
    'div',
    { class: 'button-row guide-modes', role: 'group', 'aria-label': 'Reading mode' },
    guidedBtn,
    referenceBtn,
    h('span', {
      class: 'guide-mode-hint',
      text: 'Guided: one exhibit at a time. Reference: the whole page at once.',
    }),
  )

  // --- progress rail: the exhibit strip ---
  // In Reference mode a cell is a plain link to its section. In Guided mode a
  // plain click opens the step instead (a modified click still opens a tab).
  const railLinks: HTMLAnchorElement[] = STEPS.map((s, i) => {
    const a = stripLink(`rail-step-${i + 1}`, `#${s.sections[0]}`, i + 1, s.title)
    a.addEventListener('click', (event) => {
      if (mode !== 'guided' || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      goToStep(i, true)
    })
    return a
  })
  const cells: HTMLAnchorElement[] = [...railLinks]
  if (document.getElementById('challenge')) {
    cells.push(stripLink('rail-step-challenge', '#challenge', STEPS.length + 1, 'Challenge'))
  }
  const rail = h(
    'nav',
    { class: 'exhibit-strip', 'aria-label': 'Lesson progress' },
    h('ol', { role: 'list' }, ...cells.map((a) => h('li', {}, a))),
  )

  // --- prev / next ---
  const prevBtn = h('button', { type: 'button' })
  const nextBtn = h('button', { type: 'button' })
  prevBtn.addEventListener('click', () => goToStep(step - 1, true))
  nextBtn.addEventListener('click', () => goToStep(step + 1, true))
  const nav = h('div', { class: 'guide-nav' }, prevBtn, nextBtn)

  function setMode(next: Mode): void {
    mode = next
    localStorage.setItem(MODE_KEY, next)
    apply()
    if (next === 'reference') sections.get(STEPS[step].sections[0])?.scrollIntoView()
  }

  function goToStep(i: number, moveFocus: boolean): void {
    step = Math.max(0, Math.min(STEPS.length - 1, i))
    apply()
    const first = sections.get(STEPS[step].sections[0])
    if (first) {
      const url = new URL(location.href)
      url.hash = STEPS[step].sections[0]
      history.replaceState(null, '', url)
      if (moveFocus) {
        const heading = first.querySelector('h2')
        if (heading) {
          heading.setAttribute('tabindex', '-1')
          heading.focus()
        }
        first.scrollIntoView()
      }
    }
  }

  function apply(): void {
    guidedBtn.setAttribute('aria-pressed', String(mode === 'guided'))
    referenceBtn.setAttribute('aria-pressed', String(mode === 'reference'))
    const inStep = new Set(STEPS[step].sections)
    for (const [id, el] of sections) el.hidden = mode === 'guided' && !inStep.has(id)
    railLinks.forEach((b, i) => {
      if (mode === 'guided' && i === step) b.setAttribute('aria-current', 'step')
      else b.removeAttribute('aria-current')
    })
    nav.hidden = mode === 'reference'
    prevBtn.hidden = step === 0
    nextBtn.hidden = step === STEPS.length - 1
    if (step > 0) prevBtn.textContent = `‹ Back: ${STEPS[step - 1].label}`
    if (step < STEPS.length - 1) nextBtn.textContent = `Next: ${STEPS[step + 1].label} ›`
  }

  // deep links: opening or following #exhibit-N lands on the owning step
  window.addEventListener('hashchange', () => {
    const target = stepOfSection(location.hash.slice(1))
    if (target >= 0 && mode === 'guided' && target !== step) goToStep(target, true)
  })

  barRoot.append(rail, modeGroup)
  navRoot.append(nav)
  apply()
  return { setMode }
}
