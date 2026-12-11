import test from 'node:test'
import assert from 'node:assert/strict'
import { assessNutrition } from '../src/engines/nutrition/nutritionAssessment.js'

test('preserves a valid nutrient measurement for assessment', () => {
  const result = assessNutrition({
    detected: true,
    nutrients: {
      sodium: {
        value: 120,
        unit: 'mg',
        basis: 'per_100g',
        values: [{ value: 120, unit: 'mg', basis: 'per_100g' }],
        conflicts: [],
      },
    },
    incompleteRows: [],
  })

  assert.equal(result.nutrients.sodium.status, 'not_assessed')
  assert.equal(result.nutrients.sodium.measurements[0].value, 120)
  assert.equal(result.nutrients.sodium.measurements[0].basis, 'per_100g')
})

test('does not assess a measurement with an unspecified basis', () => {
  const result = assessNutrition({
    detected: true,
    nutrients: {
      sodium: {
        value: 120,
        unit: 'mg',
        basis: 'unspecified',
        values: [{ value: 120, unit: 'mg', basis: 'unspecified' }],
        conflicts: [],
      },
    },
    incompleteRows: [],
  })

  assert.equal(result.nutrients.sodium.status, 'insufficient_data')
})

test('identifies conflicting nutrient measurements', () => {
  const result = assessNutrition({
    detected: true,
    nutrients: {
      protein: {
        value: 10,
        unit: 'g',
        basis: 'per_100g',
        values: [
          { value: 10, unit: 'g', basis: 'per_100g' },
          { value: 12, unit: 'g', basis: 'per_100g' },
        ],
        conflicts: [
          {
            basis: 'per_100g',
            values: [
              { value: 10, unit: 'g' },
              { value: 12, unit: 'g' },
            ],
          },
        ],
      },
    },
    incompleteRows: [],
  })

  assert.equal(result.nutrients.protein.status, 'conflicting_data')
})

test('distinguishes missing values from an unreadable nutrition panel', () => {
  const result = assessNutrition({
    detected: false,
    panelDetected: true,
    nutrients: {},
    incompleteRows: [
      {
        nutrient: 'protein',
        raw: 'Protein',
        reason: 'value_not_extracted',
      },
    ],
  })

  assert.equal(result.nutrients.protein.status, 'insufficient_data')
  assert.equal(result.nutrients.protein.measurements.length, 0)
})

test('does not invent nutrient values when the panel is missing', () => {
  const result = assessNutrition({
    detected: false,
    panelDetected: false,
    nutrients: {},
    incompleteRows: [],
  })

  assert.equal(result.panelDetected, false)
  assert.deepEqual(result.nutrients, {})
})
