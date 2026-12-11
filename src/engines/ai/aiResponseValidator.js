const ALLOWED_AREAS = new Set([
  'general',
  'ingredients',
  'allergens',
  'nutrition',
  'personalised_nutrition',
])

const FORBIDDEN_CLAIMS = [
  /\bsafe\s+to\s+eat\b/i,
  /\ballergen[- ]free\b/i,
  /\bguaranteed\s+(safe|harmless)\b/i,
  /\bwill\s+not\s+cause\s+(an?\s+)?allergic/i,
  /\bdiagnos(?:e|es|ed|ing|is)\b/i,
  /\bcure\b/i,
  /\bprescrib(?:e|es|ed|ing)\b/i,
  /\bstop\s+taking\s+(your\s+)?medication\b/i,
  /\bchange\s+(your\s+)?medication\b/i,
]

function collectEvidencePaths(value, path = '', paths = new Set()) {
  if (value === null || value === undefined || value === '') {
    return paths
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      collectEvidencePaths(item, `${path}[${index}]`, paths)
    })
    if (value.length > 0 && path) paths.add(path)
    return paths
  }

  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      const childPath = path ? `${path}.${key}` : key
      collectEvidencePaths(item, childPath, paths)
    }
    if (path && Object.keys(value).length > 0) paths.add(path)
    return paths
  }

  if (path) paths.add(path)
  return paths
}

function collectNumbers(value) {
  const text = typeof value === 'string'
    ? value
    : JSON.stringify(value ?? {})

  return new Set(
    (text.match(/\d+(?:[.,]\d+)?/g) || [])
      .map((number) => number.replace(',', '.')),
  )
}

function containsForbiddenClaim(value) {
  return FORBIDDEN_CLAIMS.some((pattern) => pattern.test(value))
}

function isStringArray(value) {
  return Array.isArray(value) &&
    value.every((item) => typeof item === 'string' && item.trim().length > 0)
}

export function validateAIResponse(response, evidence) {
  const errors = []

  if (!response || typeof response !== 'object' || Array.isArray(response)) {
    return { valid: false, errors: ['Response must be an object.'] }
  }

  if (typeof response.summary !== 'string' ||
      !response.summary.trim() ||
      response.summary.length > 600) {
    errors.push('Summary must be a non-empty string of at most 600 characters.')
  }

  if (!Array.isArray(response.explanations) ||
      response.explanations.length > 12) {
    errors.push('Explanations must be an array containing at most 12 items.')
  }

  if (!isStringArray(response.missingInformation)) {
    errors.push('Missing information must be an array of non-empty strings.')
  }

  if (!isStringArray(response.limitations)) {
    errors.push('Limitations must be an array of non-empty strings.')
  }

  const evidencePaths = collectEvidencePaths(evidence)
  const allowedNumbers = collectNumbers(evidence)

  const textFields = [
    response.summary,
    ...(Array.isArray(response.explanations)
      ? response.explanations.map((item) => item?.explanation)
      : []),
    ...(Array.isArray(response.missingInformation)
      ? response.missingInformation
      : []),
    ...(Array.isArray(response.limitations)
      ? response.limitations
      : []),
  ]

  for (const value of textFields) {
    if (typeof value !== 'string') {
      errors.push('Every explanation and text field must be a string.')
      continue
    }

    if (containsForbiddenClaim(value)) {
      errors.push('Response contains a prohibited medical or allergy-safety claim.')
    }

    const numbers = value.match(/\b\d+(?:[.,]\d+)?\b/g) || []

    for (const number of numbers) {
      if (!allowedNumbers.has(number.replace(',', '.'))) {
        errors.push(`Response contains an unsupported numerical value: ${number}.`)
      }
    }
  }

  if (Array.isArray(response.explanations)) {
    response.explanations.forEach((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push(`Explanation ${index} must be an object.`)
        return
      }

      if (!ALLOWED_AREAS.has(item.area)) {
        errors.push(`Explanation ${index} has an unsupported area.`)
      }

      if (typeof item.explanation !== 'string' ||
          !item.explanation.trim() ||
          item.explanation.length > 1200) {
        errors.push(`Explanation ${index} must contain up to 1200 characters.`)
      }

      if (!Array.isArray(item.evidenceRefs) ||
          item.evidenceRefs.length === 0 ||
          !item.evidenceRefs.every((ref) =>
            typeof ref === 'string' && evidencePaths.has(ref)
          )) {
        errors.push(`Explanation ${index} contains missing or invalid evidence references.`)
      }
    })
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}
