/** The lab's own memory in this browser: the look on the stage, the tab, the small sizes and kept looks. Private windows may
 * refuse it, so every read and write is allowed to fail. */
const KEY = 'brgv-logo-lab'
export const store = {
  get(k: string): unknown { try { return JSON.parse(localStorage.getItem(`${KEY}.${k}`) ?? 'null') } catch { return null } },
  set(k: string, v: unknown) { try { localStorage.setItem(`${KEY}.${k}`, JSON.stringify(v)); return true } catch { return false } },
}
