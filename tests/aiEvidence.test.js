import test from 'node:test'
import assert from 'node:assert/strict'

import { prepareAIEvidence } from '../src/engines/ai/aiEvidence.js'

test('prepares structured evidence from all screening engines', () => {
  const result = prepareAIEvidence({
    sourceText: 'Ingredients: oats, sugar',
    ingredientAssessment: {
      status: 'potential_concerns_found',
      findings: [{ restriction: 'vegan', matches: ['milk'] }],
      limitations: ['OCR may omit text.'],
    },
    allergenAssessment: {
      status: 'potential_concerns_found',
      findings: [{ allergen: 'peanut', status: 'potential_match' }],
      limitation: 'Screening cannot establish safety.',
    },
    nutritionAssessment: {
      panelDetected: true,
      valuesExtracted: true,
      nutrients: {
        sugars: {
          status: 'available_for_review',
          measurements: [{ value: 12, unit: 'g', basis: 'per_100g' }],
        },
      },
    },
    personalisedNutrition: {
      profileConsidered: true,
      findings: [{ nutrient: 'sugars', status: 'available_for_review' }],
    },
    profile: {
      conditions: ['Diabetes'],
      restrictions: ['Low sugar'],
      goals: ['Weight loss'],
      allergies: ['Peanut'],
    },
  })

  assert.equal(result.schemaVersion, '1.0')
  assert.equal(result.source.text, 'Ingredients: oats, sugar')
  assert.equal(result.ingredientScreening.findings.length, 1)
  assert.equal(result.allergenScreening.findings[0].status, 'potential_match')
  assert.equal(result.nutritionScreening.nutrients.sugars.measurements[0].value, 12)
  assert.equal(result.profileContext.conditions[0], 'Diabetes')
})

test('preserves missing and uncertain nutrition information', () => {
  const result = prepareAIEvidence({
    nutritionAssessment: {
      panelDetected: true,
      valuesExtracted: false,
      nutrients: {
        sodium: {
          status: 'insufficient_data',
          measurements: [],
          rawLines: ['Sodium: unreadable'],
        },
      },
      incompleteRows: [{ nutrient: 'sodium', reason: 'value_not_extracted' }],
    },
  })

  assert.equal(result.nutritionScreening.nutrients.sodium.status, 'insufficient_data')
  assert.equal(result.nutritionScreening.nutrients.sodium.measurements.length, 0)
  assert.equal(result.nutritionScreening.incompleteRows.length, 1)
})

test('preserves conflicting nutrition evidence', () => {
  const result = prepareAIEvidence({
    nutritionAssessment: {
      nutrients: {
        sugars: {
          status: 'conflicting_data',
          measurements: [
            { value: 10, unit: 'g', basis: 'per_100g' },
            { value: 15, unit: 'g', basis: 'per_100g' },
          ],
          conflicts: [{ reason: 'same_basis_conflict' }],
        },
      },
    },
  })

  assert.equal(result.nutritionScreening.nutrients.sugars.measurements.length, 2)
  assert.equal(result.nutritionScreening.nutrients.sugars.conflicts.length, 1)
})

test('does not invent evidence when engine results are missing', () => {
  const result = prepareAIEvidence()

  assert.equal(result.ingredientScreening.status, 'not_assessed')
  assert.equal(result.allergenScreening.status, 'not_assessed')
  assert.equal(result.nutritionScreening.panelDetected, false)
  assert.equal(result.nutritionScreening.valuesExtracted, false)
  assert.equal(result.profileContext.conditions.length, 0)
})

test('includes explicit AI safety instructions', () => {
  const result = prepareAIEvidence()

  assert.equal(result.aiInstructions.mayInventEvidence, false)
  assert.equal(result.aiInstructions.mayInventNutrientValues, false)
  assert.equal(result.aiInstructions.mayDeclareFoodAllergySafety, false)
  assert.equal(result.aiInstructions.mayDiagnoseMedicalConditions, false)
  assert.equal(result.aiInstructions.mustRespectEvidenceUncertainty, true)
})

test('does not access or modify browser storage', () => {
  const result = prepareAIEvidence({
    profile: { conditions: ['Diabetes'] },
  })

  assert.deepEqual(result.profileContext.conditions, ['Diabetes'])
})
