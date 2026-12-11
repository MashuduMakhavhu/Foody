import test from 'node:test'
import assert from 'node:assert/strict'
import { assessAllergens } from '../src/engines/allergen/allergenEngine.js'

test('detects a selected peanut allergen', () => {
  const result = assessAllergens('Ingredients: peanuts, salt and oil.', ['Peanuts'])

  assert.equal(result.findings[0].status, 'potential_match')
  assert.ok(result.findings[0].matches.some((term) => ['peanut', 'peanuts'].includes(term)))
})

test('detects precautionary allergen wording', () => {
  const result = assessAllergens(
    'May contain traces of peanuts.',
    ['Peanuts'],
  )

  assert.ok(result.findings[0].evidenceTypes.includes('precautionary_statement'))
})

test('detects explicit allergen declarations', () => {
  const result = assessAllergens(
    'Allergen information: Contains milk.',
    ['Milk'],
  )

  assert.ok(result.findings[0].evidenceTypes.includes('allergen_declaration'))
})

test('does not mark an undetected allergen as safe', () => {
  const result = assessAllergens(
    'Ingredients: rice, salt and water.',
    ['Peanuts'],
  )

  assert.equal(result.findings[0].status, 'not_detected')
  assert.match(result.findings[0].detail, /does not establish/i)
})

test('supports multiple selected allergens independently', () => {
  const result = assessAllergens(
    'Ingredients: wheat flour, milk powder.',
    ['Wheat', 'Milk', 'Peanuts'],
  )

  assert.equal(result.findings[0].status, 'potential_match')
  assert.equal(result.findings[1].status, 'potential_match')
  assert.equal(result.findings[2].status, 'not_detected')
})

test('handles empty and invalid input', () => {
  assert.deepEqual(assessAllergens('', []).findings, [])
  assert.deepEqual(assessAllergens(null, null).findings, [])
})

test('does not crash on an unsupported allergen selection', () => {
  const result = assessAllergens('Ingredients: rice.', ['Unknown allergen'])

  assert.equal(result.findings[0].status, 'not_assessed')
})

test('does not confuse plant-based milk alternatives with dairy milk', () => {
  const result = assessAllergens(
    'Ingredients: almond milk, oat milk, coconut milk.',
    ['Milk'],
  )

  assert.equal(result.findings[0].status, 'not_detected')
})

test('does not treat cocoa butter as a milk allergen', () => {
  const result = assessAllergens(
    'Ingredients: cocoa butter, sugar and cocoa powder.',
    ['Milk'],
  )

  assert.equal(result.findings[0].status, 'not_detected')
})

test('does not interpret a free-from claim as evidence of allergen presence', () => {
  const result = assessAllergens(
    'Allergen information: Free from peanuts.',
    ['Peanuts'],
  )

  assert.equal(result.findings[0].status, 'not_detected')
})

test('distinguishes a free-from claim from a later precautionary warning on the same line', () => {
  const result = assessAllergens(
    'Allergen information: Free from peanuts. May contain traces of peanuts.',
    ['Peanuts'],
  )

  const finding = result.findings[0]

  assert.equal(finding.status, 'potential_match')
  assert.ok(finding.evidenceTypes.includes('negative_label_claim'))
  assert.ok(finding.evidenceTypes.includes('precautionary_statement'))
})

test('distinguishes a negative claim from a later positive declaration', () => {
  const result = assessAllergens(
    'Free from peanuts. Contains peanuts.',
    ['Peanuts'],
  )

  const finding = result.findings[0]

  assert.equal(finding.status, 'potential_match')
  assert.ok(finding.evidenceTypes.includes('negative_label_claim'))
  assert.ok(finding.evidenceTypes.includes('allergen_declaration'))
})

test('classifies different allergens independently within the same sentence', () => {
  const result = assessAllergens(
    'May contain peanuts, but contains milk.',
    ['Peanuts', 'Milk'],
  )

  assert.ok(
    result.findings[0].evidenceTypes.includes('precautionary_statement'),
  )
  assert.ok(
    result.findings[1].evidenceTypes.includes('allergen_declaration'),
  )
})

test('uses the nearest evidence phrase when multiple claims precede an allergen', () => {
  const result = assessAllergens(
    'Allergen information: Free from peanuts.',
    ['Peanuts'],
  )

  assert.deepEqual(
    result.findings[0].evidenceTypes,
    ['negative_label_claim'],
  )
})

test('detects conflicting free-from and precautionary claims in the same sentence', () => {
  const result = assessAllergens(
    'Free from peanuts, may contain traces of peanuts.',
    ['Peanuts'],
  )

  const finding = result.findings[0]

  assert.equal(finding.status, 'potential_match')
  assert.ok(finding.evidenceTypes.includes('negative_label_claim'))
  assert.ok(finding.evidenceTypes.includes('precautionary_statement'))
})

test('does not let a later free-from claim erase an earlier positive declaration', () => {
  const result = assessAllergens(
    'Contains peanuts, but free from peanuts.',
    ['Peanuts'],
  )

  const finding = result.findings[0]

  assert.equal(finding.status, 'potential_match')
  assert.ok(finding.evidenceTypes.includes('allergen_declaration'))
  assert.ok(finding.evidenceTypes.includes('negative_label_claim'))
})

test('recognises less-obvious allergen names in compound ingredients', () => {
  const cases = [
    {
      label: 'Ingredients: peanut flour and salt.',
      allergen: 'Peanuts',
      expectedTerm: 'peanut',
    },
    {
      label: 'Ingredients: whey powder and sugar.',
      allergen: 'Milk',
      expectedTerm: 'whey',
    },
    {
      label: 'Ingredients: sodium caseinate.',
      allergen: 'Milk',
      expectedTerm: 'caseinate',
    },
    {
      label: 'Ingredients: egg albumen.',
      allergen: 'Eggs',
      expectedTerm: 'albumen',
    },
    {
      label: 'Ingredients: tahini and lemon juice.',
      allergen: 'Sesame',
      expectedTerm: 'tahini',
    },
  ]

  for (const item of cases) {
    const result = assessAllergens(item.label, [item.allergen])
    const finding = result.findings[0]

    assert.equal(
      finding.status,
      'potential_match',
      `Failed to detect ${item.expectedTerm}`,
    )

    assert.ok(
      finding.matches.includes(item.expectedTerm),
      `Expected ${item.expectedTerm} to be detected`,
    )
  }
})

test('does not flag unrelated botanical names or embedded words as allergens', () => {
  const cases = [
    {
      label: 'Ingredients: milk thistle extract.',
      allergen: 'Milk',
    },
    {
      label: 'Ingredients: eggplant and olive oil.',
      allergen: 'Eggs',
    },
    {
      label: 'Ingredients: crabapple extract.',
      allergen: 'Crustaceans',
    },
    {
      label: 'Ingredients: selfish behaviour is not an ingredient.',
      allergen: 'Fish',
    },
  ]

  for (const item of cases) {
    const result = assessAllergens(item.label, [item.allergen])

    assert.equal(
      result.findings[0].status,
      'not_detected',
      `Unexpected ${item.allergen} match in: ${item.label}`,
    )
  }
})

test('detects fish oil as a possible fish allergen', () => {
  const result = assessAllergens(
    'Ingredients: fish oil, vegetable oil and salt.',
    ['Fish'],
  )

  assert.equal(result.findings[0].status, 'potential_match')
  assert.ok(result.findings[0].matches.includes('fish'))
})

test('detects fish gelatin as a possible fish allergen', () => {
  const result = assessAllergens(
    'Ingredients: fish gelatin and sugar.',
    ['Fish'],
  )

  assert.equal(result.findings[0].status, 'potential_match')
  assert.ok(result.findings[0].matches.includes('fish'))
})

test('does not treat fish-shaped wording as evidence of fish ingredients', () => {
  const result = assessAllergens(
    'Ingredients: fish-shaped crackers, wheat flour and salt.',
    ['Fish'],
  )

  assert.equal(result.findings[0].status, 'not_detected')
})

test('retains artificial crab flavour as an uncertain crustacean match', () => {
  const result = assessAllergens(
    'Ingredients: artificial crab flavour, starch and salt.',
    ['Crustaceans'],
  )

  assert.equal(result.findings[0].status, 'potential_match')
  assert.ok(result.findings[0].matches.includes('crab'))
})

test('recognises shellfish ingredients in compound ingredient names', () => {
  const cases = [
    {
      label: 'Ingredients: shrimp paste and salt.',
      allergen: 'Crustaceans',
      expectedTerm: 'shrimp',
    },
    {
      label: 'Ingredients: prawn extract and spices.',
      allergen: 'Crustaceans',
      expectedTerm: 'prawn',
    },
    {
      label: 'Ingredients: crab flavouring and starch.',
      allergen: 'Crustaceans',
      expectedTerm: 'crab',
    },
  ]

  for (const item of cases) {
    const result = assessAllergens(item.label, [item.allergen])
    const finding = result.findings[0]

    assert.equal(finding.status, 'potential_match')
    assert.ok(finding.matches.includes(item.expectedTerm))
  }
})

test('treats unspecified shellfish as relevant to crustacean and mollusc screening', () => {
  const label = 'Ingredients: shellfish extract and salt.'

  for (const allergen of ['Crustaceans', 'Molluscs']) {
    const result = assessAllergens(label, [allergen])

    assert.equal(
      result.findings[0].status,
      'potential_match',
      `Expected shellfish to be flagged for ${allergen}`,
    )
  }
})

test('does not match crab inside the unrelated word crabapple', () => {
  const result = assessAllergens(
    'Ingredients: crabapple extract and sugar.',
    ['Crustaceans'],
  )

  assert.equal(result.findings[0].status, 'not_detected')
})

test('recognises additional milk protein names', () => {
  const cases = [
    {
      label: 'Ingredients: beta-lactoglobulin and sugar.',
      expectedTerm: 'beta-lactoglobulin',
    },
    {
      label: 'Ingredients: lactoglobulin and salt.',
      expectedTerm: 'lactoglobulin',
    },
    {
      label: 'Ingredients: lactoferrin and vitamins.',
      expectedTerm: 'lactoferrin',
    },
  ]

  for (const item of cases) {
    const result = assessAllergens(item.label, ['Milk'])
    const finding = result.findings[0]

    assert.equal(finding.status, 'potential_match')
    assert.ok(
      finding.matches.includes(item.expectedTerm),
      `Expected ${item.expectedTerm} to be detected`,
    )
  }
})

test('recognises alpha-lactalbumin using the existing lactalbumin rule', () => {
  const result = assessAllergens(
    'Ingredients: alpha-lactalbumin and sugar.',
    ['Milk'],
  )

  assert.equal(result.findings[0].status, 'potential_match')
  assert.ok(result.findings[0].matches.includes('lactalbumin'))
})

test('recognises additional egg-derived proteins and ingredients', () => {
  const cases = [
    {
      label: 'Ingredients: ovomucoid and sugar.',
      expectedTerm: 'ovomucoid',
    },
    {
      label: 'Ingredients: ovotransferrin and salt.',
      expectedTerm: 'ovotransferrin',
    },
    {
      label: 'Ingredients: egg white powder.',
      expectedTerm: 'egg',
    },
    {
      label: 'Ingredients: egg yolk and oil.',
      expectedTerm: 'egg',
    },
    {
      label: 'Ingredients: dried egg solids.',
      expectedTerm: 'egg',
    },
  ]

  for (const item of cases) {
    const result = assessAllergens(item.label, ['Eggs'])
    const finding = result.findings[0]

    assert.equal(finding.status, 'potential_match')
    assert.ok(
      finding.matches.includes(item.expectedTerm),
      `Expected ${item.expectedTerm} to be detected in ${item.label}`,
    )
  }
})

test('recognises common soy-derived ingredients', () => {
  const cases = [
    'Ingredients: soy lecithin and sugar.',
    'Ingredients: soy protein isolate.',
    'Ingredients: soy protein concentrate.',
    'Ingredients: hydrolysed soy protein.',
  ]

  for (const label of cases) {
    const result = assessAllergens(label, ['Soy'])

    assert.equal(
      result.findings[0].status,
      'potential_match',
      `Expected a soy match in: ${label}`,
    )
  }
})

test('does not assume generic textured vegetable protein is soy-derived', () => {
  const result = assessAllergens(
    'Ingredients: textured vegetable protein, salt and spices.',
    ['Soy'],
  )

  assert.equal(result.findings[0].status, 'not_detected')
})

test('recognises alternative soy ingredient terminology', () => {
  const cases = [
    'Ingredients: soya flour and salt.',
    'Ingredients: soya protein and spices.',
    'Ingredients: textured soy protein.',
    'Ingredients: soy flour and water.',
  ]

  for (const label of cases) {
    const result = assessAllergens(label, ['Soy'])

    assert.equal(
      result.findings[0].status,
      'potential_match',
      `Expected a soy match in: ${label}`,
    )
  }
})

test('does not report an empty label as successfully screened', () => {
  const result = assessAllergens('', ['Peanuts'])

  assert.equal(result.findings[0].status, 'not_assessed')
  assert.match(result.findings[0].detail, /no usable label text/i)
})

test('reports an overall not-assessed status when no allergen can be screened', () => {
  const result = assessAllergens('', ['Peanuts', 'Milk'])

  assert.equal(result.status, 'not_assessed')
})

test('does not report unsupported selections as successfully screened', () => {
  const result = assessAllergens(
    'Ingredients: rice and salt.',
    ['Unknown allergen'],
  )

  assert.equal(result.findings[0].status, 'not_assessed')
  assert.equal(result.status, 'not_assessed')
})

test('reports partial assessment when supported and unsupported allergens are selected', () => {
  const result = assessAllergens(
    'Ingredients: rice and salt.',
    ['Peanuts', 'Unknown allergen'],
  )

  assert.equal(result.findings[0].status, 'not_detected')
  assert.equal(result.findings[1].status, 'not_assessed')
  assert.equal(result.status, 'partially_assessed')
})

test('preserves potential concerns when another selected allergen is unsupported', () => {
  const result = assessAllergens(
    'Ingredients: peanuts and salt.',
    ['Peanuts', 'Unknown allergen'],
  )

  assert.equal(result.status, 'potential_concerns_found')
})
