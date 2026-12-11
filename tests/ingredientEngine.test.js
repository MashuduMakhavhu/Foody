import test from 'node:test'
import assert from 'node:assert/strict'
import { assessIngredients } from '../src/engines/ingredient/ingredientEngine.js'

test('flags a possible gluten source', () => {
  const result = assessIngredients(
    'Ingredients: wheat flour, water, salt.',
    ['Gluten-free'],
  )

  assert.equal(result.findings.length, 1)
  assert.deepEqual(result.findings[0].matches, ['wheat'])
})

test('only applies selected restrictions', () => {
  const result = assessIngredients(
    'Ingredients: wheat flour, milk.',
    ['Vegan'],
  )

  assert.equal(result.findings.length, 1)
  assert.equal(result.findings[0].restriction, 'Vegan')
})

test('does not claim a product is safe when no terms match', () => {
  const result = assessIngredients(
    'Ingredients: rice, water, salt.',
    ['Gluten-free'],
  )

  assert.equal(result.findings.length, 0)
  assert.equal(result.status, 'no_matching_terms_found')
  assert.ok(result.limitations.some((item) => item.includes('does not establish')))
})

test('recognises diabetes and kidney disease profile flags', () => {
  const result = assessIngredients(
    'Ingredients: oats.',
    [],
    ['Type 2 diabetes', 'Kidney disease'],
  )

  assert.equal(result.hasDiabetes, true)
  assert.equal(result.hasKidneyDisease, true)
})

test('distinguishes precautionary allergen wording', () => {
  const result = assessIngredients(
    'May contain traces of milk.',
    ['Vegan'],
  )

  assert.ok(
    result.findings[0].evidenceTypes.includes('precautionary_statement'),
  )
})

test('does not flag almond milk as animal-derived milk', () => {
  const result = assessIngredients(
    'Ingredients: water, almond milk, salt.',
    ['Vegan'],
  )

  assert.equal(result.findings.length, 0)
})

test('does not match wheat inside unrelated words', () => {
  const result = assessIngredients(
    'Ingredients: buckwheat flour and wheatgrass.',
    ['Gluten-free'],
  )

  assert.equal(result.findings.length, 0)
})

test('recognises ingredient terms regardless of capitalisation', () => {
  const result = assessIngredients(
    'Ingredients: WHEAT FLOUR.',
    ['Gluten-free'],
  )

  assert.deepEqual(result.findings[0].matches, ['wheat'])
})

test('handles empty and invalid input safely', () => {
  const result = assessIngredients(null, null, null)

  assert.equal(result.findings.length, 0)
  assert.equal(result.hasDiabetes, false)
  assert.equal(result.hasKidneyDisease, false)
})

test('does not let a nearby precautionary warning change ingredient evidence', () => {
  const result = assessIngredients(
    'Ingredients: milk powder.\nMay contain traces of peanuts.',
    ['Vegan'],
  )

  assert.ok(
    result.findings[0].evidenceTypes.includes('ingredient_or_label_text'),
  )
  assert.ok(
    !result.findings[0].evidenceTypes.includes('precautionary_statement'),
  )
})

test('detects animal-derived ingredients inside compound ingredients', () => {
  const result = assessIngredients(
    'Ingredients: cereal bar (oats, chocolate (sugar, cocoa, milk powder)).',
    ['Vegan'],
  )

  assert.ok(result.findings.length > 0)
  assert.ok(result.findings[0].matches.includes('milk'))
})
