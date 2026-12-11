import test from 'node:test'
import assert from 'node:assert/strict'
import { parseFoodLabel } from '../src/engines/label/labelEngine.js'

test('separates ingredients, allergens and nutrition', () => {
  const result = parseFoodLabel(`
Ingredients: Rice, milk powder, sugar.
Contains: Milk.
May contain traces of peanuts.
Nutrition information per 100 g
Protein 6.5 g
Sodium 120 mg
`)

  assert.match(result.sections.ingredients.text, /Rice/)
  assert.match(result.sections.allergenDeclaration.text, /Milk/)
  assert.match(result.sections.precautionaryStatements.text, /peanuts/)
  assert.match(result.sections.nutrition.text, /Protein 6.5 g/)
  assert.match(result.sections.nutrition.text, /Sodium 120 mg/)
})

test('recognises tabulated nutrient rows without a nutrition heading', () => {
  const result = parseFoodLabel(`
Ingredients: Oats, sugar, salt.
Protein       6.5 g
Carbohydrates 24 g
Sodium        12 mg
`)

  assert.match(result.sections.nutrition.text, /Protein\s+6.5 g/)
  assert.match(result.sections.nutrition.text, /Sodium\s+12 mg/)
  assert.doesNotMatch(result.sections.ingredients.text, /Sodium/)
})

test('preserves unusual sodium measurements without correcting them', () => {
  const result = parseFoodLabel(`
Nutrition information
Sodium 12 g
`)

  assert.match(result.sections.nutrition.text, /Sodium 12 g/)
  assert.ok(result.warnings.some(warning => warning.includes('Unusual sodium')))
})

test('recognises serving information', () => {
  const result = parseFoodLabel(`
Ingredients: Corn, sunflower oil.
Serving size: 30 g
Nutrition information
Energy 500 kJ
`)

  assert.match(result.sections.servingInformation.text, /30 g/)
  assert.match(result.sections.nutrition.text, /Energy 500 kJ/)
})

test('preserves text it cannot confidently classify', () => {
  const result = parseFoodLabel(`
Ingredients: Rice, water.
Imported and distributed by Example Foods.
`)

  assert.match(result.sections.unclassified.text, /Imported and distributed/)
  assert.equal(result.metadata.hasUnclassifiedText, true)
})

test('handles empty and invalid input safely', () => {
  assert.equal(parseFoodLabel('').sections.ingredients.detected, false)
  assert.equal(parseFoodLabel(null).sections.nutrition.detected, false)
})

test('preserves the original OCR text', () => {
  const original = 'Ingredients: Rice, water.\nSodium 12 g'
  const result = parseFoodLabel(original)

  assert.equal(result.sourceText, original)
})

test('keeps multi-line ingredient lists together', () => {
  const result = parseFoodLabel(`
Ingredients:
Wholegrain oats,
sugar,
sunflower oil,
salt.
Nutrition information
Protein 8.5 g
`)

  assert.match(result.sections.ingredients.text, /Wholegrain oats/)
  assert.match(result.sections.ingredients.text, /sunflower oil/)
  assert.match(result.sections.ingredients.text, /salt/)
  assert.doesNotMatch(result.sections.ingredients.text, /Protein/)
})

test('recognises nutrition before ingredients', () => {
  const result = parseFoodLabel(`
Nutrition information per 100 g
Energy 850 kJ
Protein 6.5 g
Ingredients: Rice, water, salt.
`)

  assert.match(result.sections.nutrition.text, /Energy 850 kJ/)
  assert.match(result.sections.ingredients.text, /Rice/)
})

test('recognises tab-separated nutrition measurements', () => {
  const result = parseFoodLabel(
    'Nutrition information\nProtein\t\t6.5 g\nSodium\t\t120 mg',
  )

  assert.match(result.sections.nutrition.text, /Protein/)
  assert.match(result.sections.nutrition.text, /Sodium/)
})

test('preserves decimal commas and microgram measurements', () => {
  const result = parseFoodLabel(`
Nutrition information
Protein 6,5 g
Vitamin B12 2,4 µg
`)

  assert.match(result.sections.nutrition.text, /6,5 g/)
  assert.match(result.sections.nutrition.text, /2,4 µg/)
})

test('recognises allergen information embedded in ingredients', () => {
  const result = parseFoodLabel(
    'Ingredients: Oats, sugar, milk powder (contains milk).',
  )

  assert.match(result.sections.ingredients.text, /milk powder/)
  assert.match(result.sections.allergenDeclaration.text, /contains milk/i)
})

test('preserves ingredients and extracts precautionary warnings on the same line', () => {
  const result = parseFoodLabel(
    'Ingredients: Oats, sugar, sunflower oil. May contain peanuts and tree nuts.',
  )

  assert.match(result.sections.ingredients.text, /Oats/)
  assert.match(result.sections.ingredients.text, /sunflower oil/)
  assert.doesNotMatch(result.sections.ingredients.text, /May contain/i)
  assert.match(result.sections.precautionaryStatements.text, /peanuts/i)
})

test('preserves compound ingredients and their sub-ingredients', () => {
  const result = parseFoodLabel(`
Ingredients: Chocolate (sugar, cocoa butter, milk powder, cocoa mass), oats, vegetable oil.
Nutrition information
Protein 8 g
`)

  assert.match(result.sections.ingredients.text, /Chocolate/)
  assert.match(result.sections.ingredients.text, /cocoa butter/)
  assert.match(result.sections.ingredients.text, /milk powder/)
  assert.match(result.sections.ingredients.text, /cocoa mass/)
  assert.match(result.sections.ingredients.text, /oats/)
  assert.doesNotMatch(result.sections.ingredients.text, /Protein/)
})

test('does not classify marketing claims as ingredients', () => {
  const result = parseFoodLabel(`
Ingredients: Oats, sugar, sunflower oil.
Suitable for vegetarians.
No artificial colours.
`)

  assert.match(result.sections.ingredients.text, /Oats/)
  assert.doesNotMatch(result.sections.ingredients.text, /Suitable for vegetarians/)
  assert.doesNotMatch(result.sections.ingredients.text, /No artificial colours/)
  assert.match(result.sections.unclassified.text, /Suitable for vegetarians/)
  assert.match(result.sections.unclassified.text, /No artificial colours/)
})

test('preserves multiple nutrition values on the same row', () => {
  const result = parseFoodLabel(`
Nutrition information
Energy 850 kJ 203 kcal
Fat 8 g 3 g
Carbohydrates 24 g 12 g
`)

  assert.match(result.sections.nutrition.text, /850 kJ 203 kcal/)
  assert.match(result.sections.nutrition.text, /Fat 8 g 3 g/)
  assert.match(result.sections.nutrition.text, /Carbohydrates 24 g 12 g/)
})


test('separates a standalone allergen declaration following ingredients on the same line', () => {
  const result = parseFoodLabel(
    'Ingredients: Oats, sugar, milk powder. Contains: Milk.',
  )

  assert.match(result.sections.ingredients.text, /Oats/)
  assert.match(result.sections.ingredients.text, /sugar/)
  assert.match(result.sections.ingredients.text, /milk powder/)
  assert.doesNotMatch(result.sections.ingredients.text, /Contains: Milk/i)
  assert.match(result.sections.allergenDeclaration.text, /Contains: Milk/i)
})
