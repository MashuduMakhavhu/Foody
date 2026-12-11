const ALLERGEN_RULES = {
  'Peanuts': ['peanut', 'peanuts', 'groundnut', 'groundnuts'],
  'Almonds': ['almond'],
  'Brazil nuts': ['brazil nut'],
  'Cashews': ['cashew'],
  'Hazelnuts': ['hazelnut', 'filbert'],
  'Macadamia nuts': ['macadamia'],
  'Pecans': ['pecan'],
  'Pistachios': ['pistachio'],
  'Walnuts': ['walnut'],
  'Milk': [
    'milk', 'whey', 'casein', 'caseinate', 'lactalbumin',
    'beta-lactoglobulin', 'lactoglobulin', 'lactoferrin',
    'milk powder', 'milk solids', 'butter', 'cream', 'cheese',
    'yoghurt', 'yogurt',
  ],
  'Eggs': ['egg', 'albumen', 'ovalbumin', 'egg powder', 'ovomucoid', 'ovotransferrin'],
  'Soy': ['soy', 'soya', 'soybean'],
  'Wheat': ['wheat', 'wheat flour', 'wheat starch', 'durum', 'spelt', 'semolina'],
  'Fish': ['fish', 'anchovy', 'salmon', 'tuna', 'sardine', 'cod'],
  'Crustaceans': ['crustacean', 'shellfish', 'shrimp', 'prawn', 'crab', 'lobster', 'crayfish'],
  'Molluscs': ['mollusc', 'mollusk', 'shellfish', 'oyster', 'squid', 'mussel', 'clam', 'scallop'],
  'Sesame': ['sesame', 'tahini'],
  'Mustard': ['mustard'],
  'Celery': ['celery'],
  'Lupin': ['lupin', 'lupine'],
  'Sulphites': ['sulphite', 'sulfite', 'sulphur dioxide', 'sulfur dioxide'],
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function findMatches(text, term) {
  const expression = new RegExp(
    `(^|[^\\p{L}\\p{N}])(${escapeRegExp(term)})(?=$|[^\\p{L}\\p{N}])`,
    'giu',
  )

  const results = []
  let match

  while ((match = expression.exec(text)) !== null) {
    const start = match.index + match[1].length
    const end = start + match[2].length

    // Classify evidence within the nearest sentence or clause.
    // This prevents a later warning from changing an earlier claim.
    const boundaries = ['.', '!', '?', ';', '\n']
    let segmentStart = 0
    let segmentEnd = text.length

    for (const boundary of boundaries) {
      segmentStart = Math.max(
        segmentStart,
        text.lastIndexOf(boundary, start - 1) + 1,
      )

      const nextBoundary = text.indexOf(boundary, end)
      if (nextBoundary !== -1) {
        segmentEnd = Math.min(segmentEnd, nextBoundary)
      }
    }

    const context = text.slice(segmentStart, segmentEnd).toLowerCase()
    const beforeMatch = text.slice(segmentStart, start).toLowerCase()

    // Plant-based milk alternatives are not dairy milk.
    if (
      term === 'milk' &&
      /(?:almond|oat|soy|soya|coconut|rice|cashew|hazelnut|hemp|pea|potato|plant[- ]based)\s+$/.test(beforeMatch)
    ) {
      continue
    }

    // Milk thistle is a plant, not dairy milk.
    if (
      term === 'milk' &&
      /^[- ]?thistle\b/i.test(text.slice(end))
    ) {
      continue
    }

    // Fish-shaped describes the form of a product, not its fish content.
    if (
      term === 'fish' &&
      /^[- ]shaped\b/i.test(text.slice(end))
    ) {
      continue
    }

    // Cocoa and shea butter are not dairy butter.
    if (
      term === 'butter' &&
      /(?:cocoa|shea)\s+$/.test(beforeMatch)
    ) {
      continue
    }

    const evidenceCues = [
      {
        type: 'precautionary_statement',
        priority: 1,
        pattern: /\b(may contain|might contain|traces of|made in (?:a )?facility|processed in (?:a )?facility|shared equipment|shared facility|manufactured on shared equipment|produced in (?:a )?facility)\b/gi,
      },
      {
        type: 'negative_label_claim',
        priority: 3,
        pattern: /\b(free from|free of|does not contain|contains no)\b/gi,
      },
      {
        type: 'allergen_declaration',
        priority: 2,
        pattern: /\b(contains|allergen information|allergen declaration|allergens)\b/gi,
      },
    ]

    let nearestCue = null

    for (const cue of evidenceCues) {
      for (const cueMatch of beforeMatch.matchAll(cue.pattern)) {
        const candidate = {
          type: cue.type,
          priority: cue.priority,
          index: cueMatch.index,
        }

        if (
          !nearestCue ||
          candidate.index > nearestCue.index ||
          (
            candidate.index === nearestCue.index &&
            candidate.priority > nearestCue.priority
          )
        ) {
          nearestCue = candidate
        }
      }
    }

    const evidenceType = nearestCue
      ? nearestCue.type
      : 'ingredient_or_label_text'

    results.push({
      term,
      evidenceType,
    })
  }

  return results
}

/**
 * Conservative label-text screening.
 * A missing match does not establish allergen absence or product safety.
 */
export function assessAllergens(text, selectedAllergies = []) {
  const source = typeof text === 'string' ? text : ''
  const selected = Array.isArray(selectedAllergies)
    ? selectedAllergies
    : []

  const findings = selected.map((allergen) => {
    const terms = ALLERGEN_RULES[allergen]

    if (!terms) {
      return {
        allergen,
        status: 'not_assessed',
        matches: [],
        evidenceTypes: [],
        detail: 'This selection is not supported by the current screening dictionary.',
      }
    }

    if (!source.trim()) {
      return {
        allergen,
        status: 'not_assessed',
        matches: [],
        evidenceTypes: [],
        detail: 'No usable label text was provided, so this allergen could not be screened.',
      }
    }

    const matches = terms.flatMap((term) => findMatches(source, term))
    const uniqueMatches = [...new Map(
      matches.map((item) => [`${item.term}:${item.evidenceType}`, item]),
    ).values()]

    const positiveMatches = uniqueMatches.filter(
      (item) => item.evidenceType !== 'negative_label_claim',
    )
    const hasNegativeClaim = uniqueMatches.some(
      (item) => item.evidenceType === 'negative_label_claim',
    )

    return {
      allergen,
      status: positiveMatches.length ? 'potential_match' : 'not_detected',
      matches: [...new Set(uniqueMatches.map((item) => item.term))],
      evidenceTypes: [...new Set(uniqueMatches.map((item) => item.evidenceType))],
      detail: positiveMatches.length
        ? 'A possible match was found in the extracted label text. Check the original packaging and manufacturer information.'
        : hasNegativeClaim
          ? 'The label contains a free-from claim for this allergen. This claim does not establish absence or safety; verify the original packaging and manufacturer information.'
          : 'No matching term was detected in the extracted text. This does not establish that the product is allergen-free.',
    }

  })

  const hasPotentialMatch = findings.some(
    (item) => item.status === 'potential_match',
  )
  const assessedCount = findings.filter(
    (item) => item.status !== 'not_assessed',
  ).length

  let status

  if (hasPotentialMatch) {
    status = 'potential_concerns_found'
  } else if (assessedCount === 0) {
    status = 'not_assessed'
  } else if (assessedCount < findings.length) {
    status = 'partially_assessed'
  } else {
    status = 'no_matches_detected'
  }

  return {
    findings,
    status,
    limitation: 'OCR can miss text, manufacturers may use other names, and cross-contact information may be incomplete. Never rely on this screening alone to decide whether a product is safe for someone with an allergy.',
  }
}
