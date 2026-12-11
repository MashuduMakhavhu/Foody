import test from 'node:test'
import assert from 'node:assert/strict'
import { assessFoodLabel } from '../src/engines/label/labelAssessment.js'

test('routes ingredients, allergen declarations and nutrition separately', () => {
  const result = assessFoodLabel(`
Ingredients: Rice, milk powder, sugar.
Contains: Milk.
May contain traces of peanuts.
Nutrition information per 100 g
Protein 6.5 g
Sodium 120 mg
Serving size: 30 g
`)

  assert.match(result.ingredientEvidence, /Rice/)
  assert.doesNotMatch(result.ingredientEvidence, /Contains: Milk/)
  assert.doesNotMatch(result.ingredientEvidence, /peanuts/)

  assert.match(result.allergenEvidence, /Rice/)
  assert.match(result.allergenEvidence, /Contains: Milk/)
  assert.match(result.allergenEvidence, /peanuts/)

  assert.match(result.nutritionEvidence, /Protein 6.5 g/)
  assert.match(result.nutritionEvidence, /Sodium 120 mg/)

  assert.equal(result.nutritionAssessment.detected, true)
  assert.equal(result.nutritionAssessment.nutrients.protein.value, 6.5)
  assert.equal(result.nutritionAssessment.nutrients.sodium.value, 120)
})

test('preserves explicit and precautionary allergen evidence', () => {
  const result = assessFoodLabel(
    `Ingredients: Rice, milk powder.
Contains: Milk.
May contain traces of peanuts.`,
    [],
    [],
    ['Milk', 'Peanuts'],
  )

  const milk = result.allergenAssessment.findings.find(
    (item) => item.allergen === 'Milk',
  )
  const peanuts = result.allergenAssessment.findings.find(
    (item) => item.allergen === 'Peanuts',
  )

  assert.equal(milk.status, 'potential_match')
  assert.ok(milk.evidenceTypes.includes('allergen_declaration'))
  assert.ok(milk.evidenceTypes.includes('ingredient_or_label_text'))
  assert.ok(!milk.evidenceTypes.includes('precautionary_statement'))

  assert.equal(peanuts.status, 'potential_match')
  assert.ok(peanuts.evidenceTypes.includes('precautionary_statement'))
})

test('does not route marketing claims into ingredient screening', () => {
  const result = assessFoodLabel(`
Suitable for vegans.
No artificial colours.
Imported and distributed by Example Foods.
`)

  assert.equal(result.ingredientEvidence, '')
  assert.equal(result.assessment.findings.length, 0)
  assert.equal(result.parsedLabel.metadata.hasUnclassifiedText, true)
})

test('passes serving information to the nutrition engine', () => {
  const result = assessFoodLabel(`
Ingredients: Oats, sugar.
Serving size: 40 g
Nutrition information
Energy 650 kJ
Protein 5 g
`)

  assert.deepEqual(
    {
      value: result.nutritionAssessment.servingSize.value,
      unit: result.nutritionAssessment.servingSize.unit,
    },
    { value: 40, unit: 'g' },
  )
})

test('does not treat unclassified text as ingredient evidence when ingredients are missing', () => {
  const result = assessFoodLabel(`
Suitable for vegetarians.
Imported and distributed by Example Foods.
Nutrition information
Protein 5 g
`)

  assert.equal(result.parsedLabel.sections.ingredients.detected, false)
  assert.equal(result.ingredientEvidence, '')
  assert.equal(result.assessment.findings.length, 0)
  assert.equal(result.nutritionAssessment.nutrients.protein.value, 5)
})

test('handles empty input without inventing findings or nutrition values', () => {
  const result = assessFoodLabel('', [], [], ['Milk'])

  assert.equal(result.ingredientEvidence, '')
  assert.equal(result.nutritionEvidence, '')
  assert.equal(result.nutritionAssessment.detected, false)
  assert.equal(result.allergenAssessment.findings[0].status, 'not_assessed')
})

test('keeps allergen declarations out of ingredient restriction screening', () => {
  const result = assessFoodLabel(
    'Contains: Milk.',
    ['Vegan'],
    [],
    ['Milk'],
  )

  assert.equal(result.assessment.findings.length, 0)
  assert.equal(result.allergenAssessment.findings[0].status, 'potential_match')
})

test('keeps precautionary warnings out of ingredient restriction screening', () => {
  const result = assessFoodLabel(
    'Ingredients: Rice, water, salt.\nMay contain traces of peanuts.',
    ['Vegan'],
    [],
    ['Peanuts'],
  )

  assert.equal(result.assessment.findings.length, 0)

  const peanuts = result.allergenAssessment.findings.find(
    (item) => item.allergen === 'Peanuts',
  )

  assert.equal(peanuts.status, 'potential_match')
  assert.ok(peanuts.evidenceTypes.includes('precautionary_statement'))
})

test('classifies ingredient evidence independently of allergen warnings', () => {
  const result = assessFoodLabel(
    'Ingredients: Oats, milk powder, sugar.\nContains: Milk.\nMay contain traces of peanuts.',
    ['Vegan'],
    [],
    ['Milk', 'Peanuts'],
  )

  assert.ok(result.assessment.findings.length > 0)
  assert.deepEqual(
    result.assessment.findings[0].evidenceTypes,
    ['ingredient_or_label_text'],
  )
})

test('returns extracted nutrition data separately from its assessment', () => {
  const result = assessFoodLabel(`
Ingredients: Rice, sugar.
Nutrition information per 100 g
Protein 6.5 g
Sodium 120 mg
`)

  assert.equal(result.parsedNutrition.nutrients.protein.value, 6.5)
  assert.equal(result.parsedNutrition.nutrients.sodium.value, 120)

  assert.equal(result.nutritionInterpretation.nutrients.protein.status, 'not_assessed')
  assert.equal(result.nutritionInterpretation.nutrients.sodium.status, 'not_assessed')

  assert.equal(
    result.nutritionInterpretation.nutrients.protein.measurements[0].basis,
    'per_100g',
  )
})

test('preserves unreadable nutrition rows through the complete pipeline', () => {
  const result = assessFoodLabel(`
Ingredients: Rice, salt.
Nutrition information
Protein
Sodium
`)

  assert.equal(result.parsedNutrition.panelDetected, true)
  assert.equal(result.parsedNutrition.detected, false)

  assert.equal(result.nutritionInterpretation.panelDetected, true)
  assert.equal(result.nutritionInterpretation.nutrients.protein.status, 'insufficient_data')
  assert.equal(result.nutritionInterpretation.nutrients.sodium.status, 'insufficient_data')
})
