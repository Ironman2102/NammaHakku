// Manager-owned shared state (localStorage). Import: import { useStore, getState, actions } from '../lib/store'
import { useSyncExternalStore } from 'react'

const KEY = 'nammahakku.v1'
const initial = {
  lang: 'kn',              // 'kn' | 'en' | 'hi'
  privacyAccepted: false,
  activeProfileId: null,
  profiles: [],            // Profile[] (see CONTRACT.md)
  docs: {},                // { [profileId]: { [docType]: { dataUrl, addedAt, ocrText } } }
  applications: [],        // Application[]
  rti: null,               // last RTI draft result + inputs: { complaint, draft, createdAt }
  lastMatchIds: {},        // { [profileId]: [schemeId] } for life-event "newly unlocked"
}

let state = load()
const listeners = new Set()

function load() {
  try { return { ...initial, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { ...initial } }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) { console.warn('store save failed (quota?)', e) }
}
function set(next) { state = next; save(); listeners.forEach(l => l()) }

export function getState() { return state }
export const uid = () => Math.random().toString(36).slice(2, 10)
export const today = () => new Date().toISOString().slice(0, 10)
export const addDays = (iso, n) => { const d = new Date(iso); d.setDate(d.getDate() + (n || 0)); return d.toISOString().slice(0, 10) }

export const actions = {
  patch(p) { set({ ...state, ...p }) },
  setLang(lang) { set({ ...state, lang }) },
  activeProfile() { return state.profiles.find(p => p.id === state.activeProfileId) || null },
  setActive(id) { set({ ...state, activeProfileId: id }) },
  /** Creates or merges a profile. Returns the profile id. */
  upsertProfile(p) {
    const id = p.id || uid()
    const exists = state.profiles.some(x => x.id === id)
    const profiles = exists
      ? state.profiles.map(x => (x.id === id ? { ...x, ...p, id, answered: { ...(x.answered || {}), ...(p.answered || {}) } } : x))
      : [...state.profiles, { relation: 'self', answered: {}, ...p, id }]
    set({ ...state, profiles, activeProfileId: state.activeProfileId || id })
    return id
  },
  removeProfile(id) {
    const docs = { ...state.docs }; delete docs[id]
    const profiles = state.profiles.filter(p => p.id !== id)
    set({ ...state, profiles, docs, activeProfileId: state.activeProfileId === id ? (profiles[0]?.id || null) : state.activeProfileId })
  },
  saveDoc(profileId, docType, doc) {
    const mine = { ...(state.docs[profileId] || {}), [docType]: { addedAt: new Date().toISOString(), ...doc } }
    set({ ...state, docs: { ...state.docs, [profileId]: mine } })
  },
  removeDoc(profileId, docType) {
    const mine = { ...(state.docs[profileId] || {}) }; delete mine[docType]
    set({ ...state, docs: { ...state.docs, [profileId]: mine } })
  },
  docsFor(profileId) { return state.docs[profileId] || {} },
  addApplication(a) { const id = a.id || uid(); set({ ...state, applications: [...state.applications.filter(x => x.id !== id), { ...a, id }] }); return id },
  updateApplication(id, p) { set({ ...state, applications: state.applications.map(a => (a.id === id ? { ...a, ...p } : a)) }) },
  removeApplication(id) { set({ ...state, applications: state.applications.filter(a => a.id !== id) }) },
  setRti(rti) { set({ ...state, rti }) },
  setLastMatch(profileId, ids) { set({ ...state, lastMatchIds: { ...state.lastMatchIds, [profileId]: ids } }) },
  clearAll() { localStorage.removeItem(KEY); set({ ...initial }) },
}

/** React hook: const [state, actions] = useStore() — re-renders on any change. */
export function useStore() {
  const s = useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb) }, () => state)
  return [s, actions]
}
