import test from 'node:test'
import assert from 'node:assert/strict'
import { assessPersonalisedNutrition } from '../src/engines/nutrition/personalisedNutrition.js'

test('matches diabetes profile to carbohydrates and sugars', () => {
  const result = assessPersonalisedNutrition({
    nutrients: {
      carbohydrates: {
        values: [{ value: 25, unit: 'g', basis: 'per_100g' }],
        conflicts: [],
      },
      sugars: {
        values: [{ value: 8, unit: 'g', basis: 'per_100g' }],
        conflicts: [],
      },
    },
  }, {
    conditions: ['Type 2 diabetes'],
  })

  assert.deepEqual(
    result.findings.map((item) => item.nutrient),
    ['carbohydrates', 'sugars'],
  )
  assert.ok(result.specialGuidance.some((item) => item.includes('total carbohydrate')))
})

test('matches hypertension and low sodium preferences', () => {
  const result = assessPersonalisedNutrition({}, {
    conditions: ['Hypertension'],
    restrictions: ['Low sodium'],
  })

  assert.deepEqual(
    result.findings.map((item) => item.nutrient),
    ['sodium', 'salt'],
  )
  assert.ok(result.findings.every((item) => item.status === 'insufficient_data'))
})

test('matches health goals to relevant nutrients', () => {
  const result = assessPersonalisedNutrition({}, {
    goals: ['Weight loss', 'Muscle development'],
  })

  assert.deepEqual(
    result.findings.map((item) => item.nutrient),
    ['energy', 'protein'],
  )
})

test('does not treat an unspecified serving basis as confirmed evidence', () => {
  const result = assessPersonalisedNutrition({
    nutrients: {
      carbohydrates: {
        values: [{ value: 20, unit: 'g', basis: 'unspecified' }],
        conflicts: [],
      },
    },
  }, {
    conditions: ['Type 1 diabetes'],
  })

  assert.equal(result.findings[0].status, 'basis_unconfirmed')
})

test('flags conflicting nutrient measurements', () => {
  const result = assessPersonalisedNutrition({
    nutrients: {
      sodium: {
        values: [
          { value: 100, unit: 'mg', basis: 'per_100g' },
          { value: 180, unit: 'mg', basis: 'per_100g' },
        ],
        conflicts: [{ basis: 'per_100g' }],
      },
    },
  }, {
    conditions: ['Hypertension'],
  })

  assert.equal(result.findings[0].status, 'conflicting_data')
})

test('recognises incomplete rows for a relevant nutrient', () => {
  const result = assessPersonalisedNutrition({
    nutrients: {},
    incompleteRows: [
      { nutrient: 'carbohydrates', raw: 'Carbohydrates', reason: 'value_not_extracted' },
    ],
  }, {
    conditions: ['Type 2 diabetes'],
  })

  assert.equal(result.findings[0].status, 'insufficient_data')
  assert.equal(result.findings[0].incompleteRows.length, 1)
})

test('provides individualised guidance for kidney disease and gout', () => {
  const result = assessPersonalisedNutrition({}, {
    conditions: ['Kidney disease', 'Gout'],
  })

  assert.equal(result.specialGuidance.length, 2)
  assert.ok(result.specialGuidance.some((item) => item.includes('renal dietitian')))
  assert.ok(result.specialGuidance.some((item) => item.includes('Purine')))
})

test('does not make recommendations when no profile is selected', () => {
  const result = assessPersonalisedNutrition({
    nutrients: {
      sugars: {
        values: [{ value: 10, unit: 'g', basis: 'per_100g' }],
        conflicts: [],
      },
    },
  }, {})

  assert.equal(result.profileConsidered, false)
  assert.deepEqual(result.findings, [])
})

test('does not classify a nutrient as safe or unsafe', () => {
  const result = assessPersonalisedNutrition({
    nutrients: {
      sodium: {
        values: [{ value: 500, unit: 'mg', basis: 'per_100g' }],
        conflicts: [],
      },
    },
  }, {
    conditions: ['Hypertension'],
  })

  assert.equal(result.findings[0].status, 'available_for_review')
  assert.equal('recommendation' in result.findings[0], false)
  assert.ok(result.limitation.includes('not medical advice'))
})
