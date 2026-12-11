const PROFILE_KEY = 'food-intelligence.profile.v1'

const EMPTY_PROFILE = {
  conditions: [],
  restrictions: [],
  goals: [],
  allergies: [],
  updatedAt: null,
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY)
    if (!raw) return { ...EMPTY_PROFILE }

    const parsed = JSON.parse(raw)

    return {
      conditions: Array.isArray(parsed.conditions) ? parsed.conditions : [],
      restrictions: Array.isArray(parsed.restrictions) ? parsed.restrictions : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      allergies: Array.isArray(parsed.allergies) ? parsed.allergies : [],
      updatedAt: parsed.updatedAt ?? null,
    }
  } catch {
    return { ...EMPTY_PROFILE }
  }
}

export function saveProfile(profile) {
  try {
    const record = {
      conditions: Array.isArray(profile.conditions) ? profile.conditions : [],
      restrictions: Array.isArray(profile.restrictions) ? profile.restrictions : [],
      goals: Array.isArray(profile.goals) ? profile.goals : [],
      allergies: Array.isArray(profile.allergies) ? profile.allergies : [],
      updatedAt: new Date().toISOString(),
    }

    localStorage.setItem(PROFILE_KEY, JSON.stringify(record))
    return true
  } catch (error) {
    console.error('Profile could not be saved:', error)
    return false
  }
}

export function deleteProfile() {
  try {
    localStorage.removeItem(PROFILE_KEY)
    return true
  } catch {
    return false
  }
}
