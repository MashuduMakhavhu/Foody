const NUTRIENT_LABELS = [
  {
    key: 'saturatedFat',
    labels: ['saturated fat', 'saturates', 'saturated fats'],
    units: ['g'],
  },
  {
    key: 'sugars',
    labels: ['of which sugars', 'total sugars', 'sugars', 'sugar'],
    units: ['g'],
  },
  {
    key: 'carbohydrates',
    labels: ['total carbohydrate', 'total carbohydrates', 'carbohydrate', 'carbohydrates', 'carbs'],
    units: ['g'],
  },
  {
    key: 'protein',
    labels: ['protein'],
    units: ['g'],
  },
  {
    key: 'totalFat',
    labels: ['total fat', 'fat'],
    units: ['g'],
  },
  {
    key: 'fibre',
    labels: ['dietary fibre', 'dietary fiber', 'fibre', 'fiber'],
    units: ['g'],
  },
  {
    key: 'sodium',
    labels: ['sodium'],
    units: ['mg', 'g'],
  },
  {
    key: 'salt',
    labels: ['salt'],
    units: ['g', 'mg'],
  },
]

function normaliseNumber(value) {
  return Number(value.replace(',', '.'))
}

function extractAmounts(text) {
  const expression = /(\d+(?:[.,]\d+)?)\s*(kcal|kj|mg|g|ml)\b/giu
  const amounts = []
  let match

  while ((match = expression.exec(text)) !== null) {
    amounts.push({
      value: normaliseNumber(match[1]),
      unit: match[2].toLowerCase(),
    })
  }

  return amounts.filter((item) => Number.isFinite(item.value))
}

function detectBasis(line, currentBasis) {
  const value = line.toLowerCase()

  if (/\b(per|\/)\s*100\s*g\b|\b100\s*g\b/.test(value)) {
    return 'per_100g'
  }

  if (/\b(per|\/)\s*100\s*ml\b|\b100\s*ml\b/.test(value)) {
    return 'per_100ml'
  }

  if (/\b(per|\/)\s*(serving|portion)\b|\b(per|\/)\s*(one|1)\s*(serving|portion)\b/.test(value)) {
    return 'per_serving'
  }

  return currentBasis
}

function extractServingSize(line) {
  const match = line.match(
    /\b(?:serving|portion)\s*size\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i,
  )

  if (!match) return null

  return {
    value: normaliseNumber(match[1]),
    unit: match[2].toLowerCase(),
    raw: match[0],
  }
}

function matchNutrientLabel(line) {
  const normalised = line
    .toLowerCase()
    .replace(/^[\s•*|]+/, '')
    .replace(/\s+/g, ' ')
    .trim()

  for (const definition of NUTRIENT_LABELS) {
    for (const label of definition.labels) {
      const expression = new RegExp(
        `^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b\\s*[:\\-]?`,
        'i',
      )

      const match = normalised.match(expression)

      if (match) {
        return {
          definition,
          remainder: normalised.slice(match[0].length),
        }
      }
    }
  }

  return null
}

function storeNutrient(
  nutrients,
  key,
  newValues,
  raw,
  options = {},
) {
  const previous = nutrients[key]

  const values = [
    ...(previous?.values || []),
    ...newValues,
  ]

  const rawLines = [
    ...(previous?.rawLines || (previous?.raw ? [previous.raw] : [])),
    raw,
  ]

  const measurementsByBasis = new Map()

  for (const item of values) {
    const groupKey = options.includeUnitInConflict
      ? `${item.basis}:${item.unit}`
      : item.basis

    if (!measurementsByBasis.has(groupKey)) {
      measurementsByBasis.set(groupKey, {
        basis: item.basis,
        unit: item.unit,
        measurements: [],
      })
    }

    const group = measurementsByBasis.get(groupKey)

    const alreadyRecorded = group.measurements.some(
      (existing) =>
        existing.value === item.value &&
        existing.unit === item.unit,
    )

    if (!alreadyRecorded) {
      group.measurements.push({
        value: item.value,
        unit: item.unit,
      })
    }
  }

  const conflicts = [...measurementsByBasis.values()]
    .filter((group) => group.measurements.length > 1)
    .map((group) => ({
      basis: group.basis,
      ...(options.includeUnitInConflict ? { unit: group.unit } : {}),
      values: group.measurements,
    }))

  nutrients[key] = {
    value: values[0].value,
    unit: values[0].unit,
    basis: values[0].basis,
    values,
    rawLines,
    conflicts,
    raw,
  }
}

/**
 * Extracts structured values from OCR text.
 *
 * This is a conservative parser, not an AI model.
 * Values are never assigned a serving basis unless the label
 * provides enough information to identify that basis.
 */
export function parseNutritionLabel(text) {
  const source = typeof text === 'string' ? text : ''
  const lines = source.split(/\r?\n/)
  const nutrients = {}
  const incompleteRows = []
  let servingSize = null
  let currentBasis = 'unspecified'
  let columnBases = null

  for (const originalLine of lines) {
    const line = originalLine.trim()
    if (!line) continue

    const detectedServingSize = extractServingSize(line)
    if (detectedServingSize) {
      servingSize = detectedServingSize
    }

    // Recognise explicit column headings.
    if (line.includes('|')) {
      const headings = line.split('|').map((item) => item.trim())
      const detectedBases = headings.map((heading) =>
        detectBasis(heading, 'unspecified'),
      )

      if (
        headings.length > 1 &&
        detectedBases.every((basis) => basis !== 'unspecified')
      ) {
        columnBases = detectedBases
        currentBasis = 'unspecified'
        continue
      }
    }

    currentBasis = detectBasis(line, currentBasis)

    // Preserve separate values only when the column layout is explicit.
    if (columnBases && line.includes('|')) {
      const cells = line.split('|').map((item) => item.trim())
      const matched = matchNutrientLabel(cells[0] || '')

      if (matched) {
        if (cells.length !== columnBases.length) {
          incompleteRows.push({
            nutrient: matched.definition.key,
            raw: line,
            reason: 'column_count_mismatch',
            expectedColumns: columnBases.length,
            actualColumns: cells.length,
          })
          continue
        }

        const values = []

        for (let index = 0; index < cells.length; index += 1) {
          const cellText = index === 0
            ? matched.remainder
            : cells[index]

          const amount = extractAmounts(cellText).find((item) =>
            matched.definition.units.includes(item.unit),
          )

          if (amount) {
            values.push({
              value: amount.value,
              unit: amount.unit,
              basis: columnBases[index],
            })
          } else {
            incompleteRows.push({
              nutrient: matched.definition.key,
              raw: cellText,
              basis: columnBases[index],
              columnIndex: index,
              reason: 'value_not_extracted',
            })
          }
        }

        if (values.length) {
          storeNutrient(
            nutrients,
            matched.definition.key,
            values,
            line,
          )
        }

        continue
      }
    }

    const lowerLine = line.toLowerCase()

    if (/^energy\b/.test(lowerLine)) {
      if (columnBases && line.includes('|')) {
        const cells = line.split('|').map((item) => item.trim())

        if (cells.length !== columnBases.length) {
          incompleteRows.push({
            nutrient: 'energy',
            raw: line,
            reason: 'column_count_mismatch',
            expectedColumns: columnBases.length,
            actualColumns: cells.length,
          })
          continue
        }

        const values = []

        for (let index = 0; index < cells.length; index += 1) {
          const amounts = extractAmounts(cells[index]).filter(
            (item) => item.unit === 'kj' || item.unit === 'kcal',
          )

          if (!amounts.length) {
            incompleteRows.push({
              nutrient: 'energy',
              raw: cells[index],
              basis: columnBases[index],
              columnIndex: index,
              reason: 'value_not_extracted',
            })
          }

          for (const amount of amounts) {
            values.push({
              ...amount,
              basis: columnBases[index],
            })
          }
        }

        if (values.length) {
          storeNutrient(
            nutrients,
            'energy',
            values,
            line,
            { includeUnitInConflict: true },
          )
        }

        continue
      }

      const amounts = extractAmounts(line).filter(
        (item) => item.unit === 'kj' || item.unit === 'kcal',
      )

      if (amounts.length) {
        storeNutrient(
          nutrients,
          'energy',
          amounts.map((item) => ({
            ...item,
            basis: currentBasis,
          })),
          line,
          { includeUnitInConflict: true },
        )
      }

      continue
    }

    const matched = matchNutrientLabel(line)
    if (!matched) continue

    const amounts = extractAmounts(matched.remainder).filter(
      (item) => matched.definition.units.includes(item.unit),
    )

    if (!amounts.length) {
      incompleteRows.push({
        nutrient: matched.definition.key,
        raw: line,
        basis: currentBasis,
        reason: 'value_not_extracted',
      })
      continue
    }

    storeNutrient(
      nutrients,
      matched.definition.key,
      amounts.map((amount) => ({
        value: amount.value,
        unit: amount.unit,
        basis: currentBasis,
      })),
      line,
    )
  }

  const detected = Object.keys(nutrients).length > 0
  const panelDetected = detected || incompleteRows.length > 0
  const valuesExtracted = detected
  const warnings = []

  if (incompleteRows.length) {
    warnings.push(
      'Some recognised nutrition rows are incomplete or could not be extracted. Check the original nutrition panel.',
    )
  }

  if (!detected) {
    warnings.push('No recognisable nutrition values were extracted.')
  }

  if (
    detected &&
    Object.values(nutrients).some((item) =>
      (item.values || []).some(
        (measurement) => measurement.basis === 'unspecified',
      ),
    )
  ) {
    warnings.push(
      'Some values have no confirmed serving basis. Check the original nutrition panel.',
    )
  }

  if (
    Object.values(nutrients).some(
      (item) => (item.conflicts || []).length > 0,
    )
  ) {
    warnings.push(
      'Conflicting measurements were found for the same nutrient and serving basis. Verify the original nutrition panel.',
    )
  }

  return {
    detected,
    panelDetected,
    valuesExtracted,
    nutrients,
    incompleteRows,
    servingSize,
    warnings,
    limitation:
      'OCR extraction can misread numbers, units and column headings. Verify every extracted value against the original packaging before relying on it.',
  }
}
