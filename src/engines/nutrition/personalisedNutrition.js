const PROFILE_NUTRIENTS = {
  conditions: {
    diabetes: ['carbohydrates', 'sugars'],
    hypertension: ['sodium', 'salt'],
    'high cholesterol': ['saturatedFat', 'totalFat'],
    'cardiovascular disease': ['saturatedFat', 'sodium'],
    'kidney disease': ['sodium', 'protein'],
  },
  restrictions: {
    'low sodium': ['sodium', 'salt'],
    'low sugar': ['sugars'],
    'low carbohydrate': ['carbohydrates'],
  },
  goals: {
    'weight loss': ['energy'],
    'weight maintenance': ['energy'],
    'muscle development': ['protein'],
  },
}

const NUTRIENT_LABELS = {
  energy: 'Energy',
  carbohydrates: 'Carbohydrates',
  sugars: 'Total sugars',
  sodium: 'Sodium',
  salt: 'Salt',
  saturatedFat: 'Saturated fat',
  totalFat: 'Total fat',
  protein: 'Protein',
}

function normaliseItems(items) {
  return Array.isArray(items)
    ? items.filter((item) => typeof item === 'string').map((item) => item.trim().toLowerCase())
    : []
}

function evidenceStatus(nutrient, incompleteRows) {
  if (Array.isArray(nutrient?.conflicts) && nutrient.conflicts.length) {
    return 'conflicting_data'
  }

  const measurements = Array.isArray(nutrient?.values) ? nutrient.values : []

  if (!measurements.length) return 'insufficient_data'

  if (measurements.some((item) => !item.basis || item.basis === 'unspecified')) {
    return 'basis_unconfirmed'
  }

  if (incompleteRows.length) return 'incomplete_data'

  return 'available_for_review'
}

/**
 * Relates extracted nutrition measurements to a user's profile.
 * Does not apply clinical thresholds or determine food suitability.
 */
export function assessPersonalisedNutrition(parsedNutrition = {}, profile = {}) {
  const source = parsedNutrition && typeof parsedNutrition === 'object' ? parsedNutrition : {}
  const nutrients = source.nutrients && typeof source.nutrients === 'object' ? source.nutrients : {}
  const incompleteRows = Array.isArray(source.incompleteRows) ? source.incompleteRows : []

  const selected = {
    conditions: normaliseItems(profile.conditions),
    restrictions: normaliseItems(profile.restrictions),
    goals: normaliseItems(profile.goals),
  }

  const relevance = new Map()

  function addRelevance(key, reason) {
    if (!relevance.has(key)) relevance.set(key, new Set())
    relevance.get(key).add(reason)
  }

  for (const condition of selected.conditions) {
    for (const [name, keys] of Object.entries(PROFILE_NUTRIENTS.conditions)) {
      if (condition.includes(name)) {
        keys.forEach((key) => addRelevance(key, `Medical condition: ${condition}`))
      }
    }
  }

  for (const restriction of selected.restrictions) {
    const keys = PROFILE_NUTRIENTS.restrictions[restriction] || []
    keys.forEach((key) => addRelevance(key, `Dietary preference: ${restriction}`))
  }

  for (const goal of selected.goals) {
    const keys = PROFILE_NUTRIENTS.goals[goal] || []
    keys.forEach((key) => addRelevance(key, `Health goal: ${goal}`))
  }

  const findings = [...relevance.entries()].map(([key, reasons]) => {
    const nutrient = nutrients[key]
    const rows = incompleteRows.filter((row) => row?.nutrient === key)

    return {
      nutrient: key,
      label: NUTRIENT_LABELS[key] || key,
      reasons: [...reasons],
      status: evidenceStatus(nutrient, rows),
      measurements: Array.isArray(nutrient?.values) ? nutrient.values : [],
      conflicts: Array.isArray(nutrient?.conflicts) ? nutrient.conflicts : [],
      incompleteRows: rows,
    }
  })

  const specialGuidance = []

  if (selected.conditions.some((item) => item.includes('kidney disease'))) {
    specialGuidance.push(
      'Kidney-related protein, sodium, potassium and phosphorus needs vary by individual and clinical circumstances. This screening cannot set personal limits. Follow guidance from a qualified clinician or renal dietitian.',
    )
  }

  if (selected.conditions.some((item) => item.includes('gout'))) {
    specialGuidance.push(
      'Purine content is not assessed. Ingredient names alone cannot establish purine content or determine whether this product is appropriate for gout.',
    )
  }

  if (selected.conditions.some((item) => item.includes('diabetes'))) {
    specialGuidance.push(
      'For diabetes, total carbohydrate and the amount actually eaten are important context. Sugar values alone do not represent total carbohydrate content.',
    )
  }

  return {
    profileConsidered:
      selected.conditions.length + selected.restrictions.length + selected.goals.length > 0,
    findings,
    specialGuidance,
    limitation:
      'This is a preliminary label review, not medical advice. It does not apply individual clinical thresholds or determine whether a product is suitable. Verify extracted values against the packaging.',
  }
}
