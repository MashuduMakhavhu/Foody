import test from 'node:test'
import assert from 'node:assert/strict'
import { parseNutritionLabel } from '../src/engines/nutrition/nutritionEngine.js'

test('extracts common nutrition values', () => {
  const result = parseNutritionLabel(`
Nutrition information per 100 g
Energy 850 kJ / 203 kcal
Protein 6.5 g
Carbohydrates 24 g
Total sugars 8.2 g
Total fat 4.5 g
Saturated fat 1.2 g
Dietary fibre 3.1 g
Sodium 120 mg
`)

  assert.equal(result.detected, true)
  assert.equal(result.nutrients.energy.values[0].value, 850)
  assert.equal(result.nutrients.energy.values[1].value, 203)
  assert.equal(result.nutrients.protein.value, 6.5)
  assert.equal(result.nutrients.carbohydrates.value, 24)
  assert.equal(result.nutrients.sugars.value, 8.2)
  assert.equal(result.nutrients.totalFat.value, 4.5)
  assert.equal(result.nutrients.saturatedFat.value, 1.2)
  assert.equal(result.nutrients.fibre.value, 3.1)
  assert.equal(result.nutrients.sodium.value, 120)
})

test('recognises per 100 g basis', () => {
  const result = parseNutritionLabel(`
Nutrition information per 100 g
Protein 5 g
`)

  assert.equal(result.nutrients.protein.basis, 'per_100g')
})

test('recognises per serving basis', () => {
  const result = parseNutritionLabel(`
Per serving
Carbohydrates 30 g
`)

  assert.equal(result.nutrients.carbohydrates.basis, 'per_serving')
})

test('does not guess an unspecified serving basis', () => {
  const result = parseNutritionLabel('Protein 5 g')

  assert.equal(result.nutrients.protein.basis, 'unspecified')
  assert.ok(result.warnings.length > 0)
})

test('preserves energy values and their bases across columns', () => {
  const result = parseNutritionLabel(`
Nutrition information
Per 100 g | Per serving
Energy 850 kJ / 203 kcal | 340 kJ / 81 kcal
`)

  assert.deepEqual(result.nutrients.energy.values, [
    { value: 850, unit: 'kj', basis: 'per_100g' },
    { value: 203, unit: 'kcal', basis: 'per_100g' },
    { value: 340, unit: 'kj', basis: 'per_serving' },
    { value: 81, unit: 'kcal', basis: 'per_serving' },
  ])
})

test('preserves repeated energy measurements and detects same-unit conflicts', () => {
  const result = parseNutritionLabel(`
Per 100 g
Energy 850 kJ / 203 kcal
Energy 900 kJ / 215 kcal
Per serving
Energy 340 kJ / 81 kcal
`)

  assert.deepEqual(result.nutrients.energy.values, [
    { value: 850, unit: 'kj', basis: 'per_100g' },
    { value: 203, unit: 'kcal', basis: 'per_100g' },
    { value: 900, unit: 'kj', basis: 'per_100g' },
    { value: 215, unit: 'kcal', basis: 'per_100g' },
    { value: 340, unit: 'kj', basis: 'per_serving' },
    { value: 81, unit: 'kcal', basis: 'per_serving' },
  ])

  assert.deepEqual(result.nutrients.energy.conflicts, [
    {
      basis: 'per_100g',
      unit: 'kj',
      values: [
        { value: 850, unit: 'kj' },
        { value: 900, unit: 'kj' },
      ],
    },
    {
      basis: 'per_100g',
      unit: 'kcal',
      values: [
        { value: 203, unit: 'kcal' },
        { value: 215, unit: 'kcal' },
      ],
    },
  ])

  assert.ok(
    result.warnings.some((warning) =>
      warning.toLowerCase().includes('conflicting'),
    ),
  )
})

test('preserves repeated nutrient measurements without overwriting', () => {
  const result = parseNutritionLabel(`
Per 100 g
Protein 10 g
Per serving
Protein 8 g
`)

  assert.equal(result.nutrients.protein.value, 10)
  assert.equal(result.nutrients.protein.unit, 'g')
  assert.equal(result.nutrients.protein.basis, 'per_100g')

  assert.deepEqual(result.nutrients.protein.values, [
    { value: 10, unit: 'g', basis: 'per_100g' },
    { value: 8, unit: 'g', basis: 'per_serving' },
  ])

  assert.deepEqual(result.nutrients.protein.rawLines, [
    'Protein 10 g',
    'Protein 8 g',
  ])
})

test('flags conflicting repeated measurements with the same basis', () => {
  const result = parseNutritionLabel(`
Per 100 g
Protein 10 g
Protein 12 g
`)

  assert.deepEqual(result.nutrients.protein.conflicts, [
    {
      basis: 'per_100g',
      values: [
        { value: 10, unit: 'g' },
        { value: 12, unit: 'g' },
      ],
    },
  ])

  assert.ok(
    result.warnings.some((warning) =>
      warning.toLowerCase().includes('conflicting'),
    ),
  )
})

test('extracts serving size', () => {
  const result = parseNutritionLabel(`
Serving size: 40 g
Energy 650 kJ
`)

  assert.deepEqual(
    {
      value: result.servingSize.value,
      unit: result.servingSize.unit,
    },
    { value: 40, unit: 'g' },
  )
})

test('supports decimal commas', () => {
  const result = parseNutritionLabel(`
Per 100 g
Protein 6,5 g
`)

  assert.equal(result.nutrients.protein.value, 6.5)
})

test('handles empty and invalid input', () => {
  assert.equal(parseNutritionLabel('').detected, false)
  assert.equal(parseNutritionLabel(null).detected, false)
})

test('does not invent values when the nutrition panel is missing', () => {
  const result = parseNutritionLabel(`
Ingredients:
Rice, water, salt.
`)

  assert.equal(result.detected, false)
  assert.deepEqual(result.nutrients, {})
})

test('preserves per 100 g and per serving values from separate columns', () => {
  const result = parseNutritionLabel(`
Nutrition information
Per 100 g | Per serving
Protein 10 g | 4 g
Carbohydrates 20 g | 8 g
`)

  assert.deepEqual(result.nutrients.protein.values, [
    { value: 10, unit: 'g', basis: 'per_100g' },
    { value: 4, unit: 'g', basis: 'per_serving' },
  ])

  assert.deepEqual(result.nutrients.carbohydrates.values, [
    { value: 20, unit: 'g', basis: 'per_100g' },
    { value: 8, unit: 'g', basis: 'per_serving' },
  ])
})

test('preserves recognised nutrient rows when their values cannot be extracted', () => {
  const result = parseNutritionLabel(`
Per 100 g
Protein 10 g
Carbohydrates
Total fat 5 g
`)

  assert.equal(result.nutrients.protein.value, 10)
  assert.equal(result.nutrients.totalFat.value, 5)
  assert.equal(result.nutrients.carbohydrates, undefined)

  assert.deepEqual(result.incompleteRows, [
    {
      nutrient: 'carbohydrates',
      raw: 'Carbohydrates',
      basis: 'per_100g',
      reason: 'value_not_extracted',
    },
  ])

  assert.ok(result.warnings.some((warning) =>
    warning.toLowerCase().includes('incomplete'),
  ))
})

test('records missing values independently in explicit nutrition columns', () => {
  const result = parseNutritionLabel(`
Per 100 g | Per serving
Protein 10 g | 4 g
Carbohydrates 20 g |
`)

  assert.deepEqual(result.nutrients.carbohydrates.values, [
    { value: 20, unit: 'g', basis: 'per_100g' },
  ])

  assert.deepEqual(result.incompleteRows, [
    {
      nutrient: 'carbohydrates',
      raw: '',
      basis: 'per_serving',
      columnIndex: 1,
      reason: 'value_not_extracted',
    },
  ])
})

test('records malformed explicit column counts instead of silently discarding the row', () => {
  const result = parseNutritionLabel(`
Per 100 g | Per serving
Protein 10 g | 4 g
Carbohydrates 20 g | 8 g | 3 g
`)

  assert.equal(result.nutrients.carbohydrates, undefined)

  assert.deepEqual(result.incompleteRows, [
    {
      nutrient: 'carbohydrates',
      raw: 'Carbohydrates 20 g | 8 g | 3 g',
      reason: 'column_count_mismatch',
      expectedColumns: 2,
      actualColumns: 3,
    },
  ])
})

test('records missing energy values independently in explicit columns', () => {
  const result = parseNutritionLabel(`
Per 100 g | Per serving
Energy 850 kJ / 203 kcal |
`)

  assert.deepEqual(result.nutrients.energy.values, [
    { value: 850, unit: 'kj', basis: 'per_100g' },
    { value: 203, unit: 'kcal', basis: 'per_100g' },
  ])

  assert.deepEqual(result.incompleteRows, [
    {
      nutrient: 'energy',
      raw: '',
      basis: 'per_serving',
      columnIndex: 1,
      reason: 'value_not_extracted',
    },
  ])
})

test('records malformed explicit energy column counts', () => {
  const result = parseNutritionLabel(`
Per 100 g | Per serving
Energy 850 kJ / 203 kcal | 340 kJ | 100 kJ
`)

  assert.equal(result.nutrients.energy, undefined)

  assert.deepEqual(result.incompleteRows, [
    {
      nutrient: 'energy',
      raw: 'Energy 850 kJ / 203 kcal | 340 kJ | 100 kJ',
      reason: 'column_count_mismatch',
      expectedColumns: 2,
      actualColumns: 3,
    },
  ])
})

test('preserves multiple ordinary nutrient measurements on one row', () => {
  const result = parseNutritionLabel(`
Per 100 g
Protein 10 g / 12 g
`)

  assert.deepEqual(result.nutrients.protein.values, [
    { value: 10, unit: 'g', basis: 'per_100g' },
    { value: 12, unit: 'g', basis: 'per_100g' },
  ])

  assert.deepEqual(result.nutrients.protein.conflicts, [
    {
      basis: 'per_100g',
      values: [
        { value: 10, unit: 'g' },
        { value: 12, unit: 'g' },
      ],
    },
  ])
})

test('distinguishes a recognised but unreadable nutrition panel from a missing panel', () => {
  const result = parseNutritionLabel(`
Nutrition information
Protein
Sodium
`)

  assert.equal(result.detected, false)
  assert.equal(result.panelDetected, true)
  assert.equal(result.valuesExtracted, false)
  assert.equal(result.incompleteRows.length, 2)
})
