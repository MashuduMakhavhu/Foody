/**
 * Interprets extracted nutrition data conservatively.
 *
 * This module does not invent nutrient values or apply
 * unsupported nutritional thresholds.
 */
export function assessNutrition(parsedNutrition = {}) {
  const source = parsedNutrition &&
    typeof parsedNutrition === 'object'
    ? parsedNutrition
    : {}

  const sourceNutrients =
    source.nutrients &&
    typeof source.nutrients === 'object'
      ? source.nutrients
      : {}

  const incompleteRows = Array.isArray(source.incompleteRows)
    ? source.incompleteRows
    : []

  const panelDetected = Boolean(
    source.panelDetected ||
    source.detected ||
    incompleteRows.length,
  )

  const nutrients = {}

  for (const [key, nutrient] of Object.entries(sourceNutrients)) {
    const measurements = Array.isArray(nutrient?.values)
      ? nutrient.values
      : nutrient &&
        Number.isFinite(nutrient.value)
        ? [{
            value: nutrient.value,
            unit: nutrient.unit,
            basis: nutrient.basis || 'unspecified',
          }]
        : []

    const hasConflict = Array.isArray(nutrient?.conflicts) &&
      nutrient.conflicts.length > 0

    const hasUnspecifiedBasis = measurements.some(
      (measurement) =>
        !measurement.basis ||
        measurement.basis === 'unspecified',
    )

    let status = 'not_assessed'

    if (hasConflict) {
      status = 'conflicting_data'
    } else if (!measurements.length || hasUnspecifiedBasis) {
      status = 'insufficient_data'
    }

    nutrients[key] = {
      status,
      measurements,
      conflicts: Array.isArray(nutrient?.conflicts)
        ? nutrient.conflicts
        : [],
      rawLines: Array.isArray(nutrient?.rawLines)
        ? nutrient.rawLines
        : nutrient?.raw
          ? [nutrient.raw]
          : [],
    }
  }

  for (const row of incompleteRows) {
    const key = row?.nutrient

    if (typeof key !== 'string' || !key || nutrients[key]) {
      continue
    }

    nutrients[key] = {
      status: 'insufficient_data',
      measurements: [],
      conflicts: [],
      rawLines: typeof row.raw === 'string' ? [row.raw] : [],
    }
  }

  return {
    panelDetected,
    valuesExtracted: Object.keys(sourceNutrients).length > 0,
    nutrients,
    warnings: [
      'Nutritional interpretation requires suitable reference values. No unsupported health thresholds have been applied.',
    ],
  }
}
