const RULES = [
  {
    restriction: 'Gluten-free',
    title: 'Possible gluten-containing source',
    detail: 'A term associated with gluten was found. Check the complete ingredient list, allergen declaration and manufacturer information. This match alone cannot establish gluten content or coeliac safety.',
    terms: ['wheat', 'barley', 'rye', 'malt', 'spelt', 'semolina', 'triticale', 'durum', 'farina'],
  },
  {
    restriction: 'Lactose-free',
    title: 'Possible milk-derived ingredient',
    detail: 'A milk-derived term was found. This does not establish the amount of lactose; some milk-derived ingredients may contain little or no lactose.',
    terms: ['lactose', 'milk powder', 'milk solids', 'whey', 'milk protein', 'casein', 'curds'],
  },
  {
    restriction: 'Vegan',
    title: 'Possible animal-derived ingredient',
    detail: 'A term commonly associated with an animal-derived ingredient was found. Check its source and the manufacturer’s product information before deciding whether the product is vegan.',
    terms: ['gelatin', 'gelatine', 'honey', 'milk', 'whey', 'casein', 'egg', 'albumen', 'fish', 'anchovy', 'shellac', 'beeswax', 'carmine'],
  },
  {
    restriction: 'Vegetarian',
    title: 'Possible ingredient of animal origin',
    detail: 'A term associated with an animal-derived ingredient was found. The source and processing method may need confirmation from the manufacturer.',
    terms: ['gelatin', 'gelatine', 'beef', 'chicken', 'pork', 'fish', 'anchovy', 'meat extract', 'animal rennet'],
  },
]

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function findTermOccurrences(text, term) {
  const expression = new RegExp(
    `(^|[^\\p{L}\\p{N}])(${escapeRegExp(term)})(?=$|[^\\p{L}\\p{N}])`,
    'giu',
  )

  const matches = []
  let match

  while ((match = expression.exec(text)) !== null) {
    const start = match.index + match[1].length
    const end = start + match[2].length

    // Plant-based milk alternatives are not animal-derived milk.
    if (
      term === 'milk' &&
      /(?:almond|oat|soy|soya|coconut|rice|cashew|hazelnut|hemp|pea|potato|plant[- ]based)\s+$/i.test(
        text.slice(Math.max(0, start - 30), start),
      )
    ) {
      continue
    }

    const lineStart = text.lastIndexOf('\n', start - 1) + 1
    const lineEndIndex = text.indexOf('\n', end)
    const lineEnd = lineEndIndex === -1 ? text.length : lineEndIndex
    const context = text.slice(lineStart, lineEnd).toLowerCase()

    let evidenceType = 'ingredient_or_label_text'

    if (/\b(may contain|might contain|traces of|made in a facility|processed in a facility|shared equipment)\b/.test(context)) {
      evidenceType = 'precautionary_statement'
    } else if (/\b(contains|allergen information|allergens)\b/.test(context)) {
      evidenceType = 'allergen_declaration'
    }

    matches.push({ term, evidenceType })
  }

  return matches
}

/**
 * Conservative rule-based ingredient screening.
 * This does not determine medical safety or product suitability.
 */
export function assessIngredients(text, restrictions = [], conditions = []) {
  const source = typeof text === 'string' ? text : ''
  const selectedRestrictions = Array.isArray(restrictions) ? restrictions : []
  const selectedConditions = Array.isArray(conditions) ? conditions : []
  const findings = []

  for (const rule of RULES) {
    if (!selectedRestrictions.includes(rule.restriction)) continue

    const occurrences = rule.terms.flatMap(
      (term) => findTermOccurrences(source, term),
    )

    if (!occurrences.length) continue

    findings.push({
      restriction: rule.restriction,
      title: rule.title,
      detail: rule.detail,
      matches: [...new Set(occurrences.map((item) => item.term))],
      evidenceTypes: [
        ...new Set(occurrences.map((item) => item.evidenceType)),
      ],
    })
  }

  const hasDiabetes = selectedConditions.some(
    (condition) =>
      typeof condition === 'string' &&
      condition.toLowerCase().includes('diabetes'),
  )

  const hasKidneyDisease = selectedConditions.includes('Kidney disease')

  return {
    findings,
    hasDiabetes,
    hasKidneyDisease,
    status: findings.length
      ? 'potential_concerns_found'
      : 'no_matching_terms_found',
    limitations: [
      'A text match is a screening signal, not proof that a product is unsuitable.',
      'OCR may omit or misread label text; review the original packaging.',
      'A missing match does not establish that a product is safe or suitable.',
    ],
  }
}
