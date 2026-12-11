import test from 'node:test'
import assert from 'node:assert/strict'
import { validateAIResponse } from '../src/engines/ai/aiResponseValidator.js'

const evidence = {
  schemaVersion: '1.0',
  source: {
    text: 'Ingredients: oats, sugar',
  },
  nutritionScreening: {
    nutrients: {
      sugars: {
        status: 'available_for_review',
        measurements: [
          { value: 12, unit: 'g', basis: 'per_100g' },
        ],
      },
    },
  },
}

function validResponse() {
  return {
    summary: 'The label lists oats and sugar.',
    explanations: [
      {
        area: 'ingredients',
        explanation: 'Oats and sugar appear in the supplied ingredient text.',
        evidenceRefs: ['source.text'],
      },
      {
        area: 'nutrition',
        explanation: 'The recorded sugar measurement is 12 g per 100 g.',
        evidenceRefs: ['nutritionScreening.nutrients.sugars.measurements[0].value'],
      },
    ],
    missingInformation: ['The manufacturer and product identity are unverified.'],
    limitations: ['The supplied label text has not been independently verified.'],
  }
}

test('accepts a structured response grounded in existing evidence', () => {
  const result = validateAIResponse(validResponse(), evidence)
  assert.equal(result.valid, true)
  assert.deepEqual(result.errors, [])
})

test('rejects invented numerical values', () => {
  const response = validResponse()
  response.explanations[1].explanation =
    'The recorded sugar measurement is 45 g per 100 g.'

  const result = validateAIResponse(response, evidence)
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('unsupported numerical value')))
})

test('rejects evidence references that do not exist', () => {
  const response = validResponse()
  response.explanations[0].evidenceRefs = ['nutritionScreening.nutrients.sodium']

  const result = validateAIResponse(response, evidence)
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('invalid evidence references')))
})

test('rejects allergy safety claims', () => {
  const response = validResponse()
  response.summary = 'This product is safe to eat.'

  const result = validateAIResponse(response, evidence)
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('prohibited')))
})

test('rejects diagnosis and treatment claims', () => {
  const response = validResponse()
  response.explanations[0].explanation =
    'This product diagnoses diabetes.'

  const result = validateAIResponse(response, evidence)
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('prohibited')))
})

test('rejects unsupported explanation areas', () => {
  const response = validResponse()
  response.explanations[0].area = 'medical_diagnosis'

  const result = validateAIResponse(response, evidence)
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('unsupported area')))
})

test('rejects malformed responses', () => {
  assert.equal(validateAIResponse(null, evidence).valid, false)
  assert.equal(validateAIResponse({}, evidence).valid, false)
})

test('rejects explanations without evidence references', () => {
  const response = validResponse()
  response.explanations[0].evidenceRefs = []

  const result = validateAIResponse(response, evidence)
  assert.equal(result.valid, false)
})

test('does not accept an invalid evidence object as a valid response', () => {
  const result = validateAIResponse(validResponse(), null)
  assert.equal(result.valid, false)
})
