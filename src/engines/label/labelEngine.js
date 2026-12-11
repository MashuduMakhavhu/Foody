const SECTION_PATTERNS = {
  ingredients: /^(ingredients?|ingredient\s+list|composition)\s*[:\-]?/i,
  nutrition: /^(nutrition\s+(information|facts|declaration)|nutritional\s+information|nutrition\s+panel)\s*[:\-]?/i,
  allergens: /^(allergen\s+(information|declaration|advice)|allergens?)\s*[:\-]?/i,
}

const NUTRIENT_ROW =
  /^(energy|calories|protein|carbohydrates?|total\s+carbohydrates?|available\s+carbohydrates?|total\s+sugars?|sugars?|added\s+sugars?|total\s+fat|fat|saturated\s+fat|trans\s+fat|dietary\s+fibre|fibre|fiber|sodium|salt)\b.*?\d[\d.,]*/i

const MEASUREMENT =
  /\d+(?:[.,]\d+)?\s*(?:mg|g|kg|ml|l|kj|kcal|µg|mcg|μg)\b/i

const PRECAUTIONARY =
  /\b(may contain|might contain|traces of|made in a facility|manufactured in a facility|shared equipment|shared facility|produced in a facility)\b/i

const ALLERGEN_DECLARATION =
  /\b(contains|allergen|allergy advice|free from)\b/i

const SERVING_INFORMATION =
  /\b(serving size|serving suggestion|per serving|servings per pack|portion size)\b/i

function makeSection(lines) {
  return {
    detected: lines.length > 0,
    lines,
    text: lines.join('\n'),
  }
}

function cleanInlineHeading(line, pattern) {
  return line.replace(pattern, '').trim().replace(/^[:\-]\s*/, '')
}

export function parseFoodLabel(input) {
  const sourceText = typeof input === 'string' ? input : ''
  const lines = sourceText
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)

  const collected = {
    ingredients: [],
    allergenDeclaration: [],
    precautionaryStatements: [],
    nutrition: [],
    servingInformation: [],
    unclassified: [],
  }

  const warnings = []
  let activeSection = null

  for (const line of lines) {
    let matchedHeading = false

    for (const [section, pattern] of Object.entries(SECTION_PATTERNS)) {
      if (!pattern.test(line)) continue

      matchedHeading = true
      activeSection =
        section === 'allergens'
          ? 'allergenDeclaration'
          : section

      const remainder = cleanInlineHeading(line, pattern)

      if (remainder) {
        if (activeSection === 'ingredients') {
          const precautionaryMatch = remainder.match(PRECAUTIONARY)
          const ingredientPart = precautionaryMatch
            ? remainder.slice(0, precautionaryMatch.index).trim().replace(/[.;,\s]+$/, '')
            : remainder

          if (ingredientPart) {
            const standaloneDeclaration = ingredientPart.match(
              /\b(?:contains|allergen(?: information| declaration)?|allergy advice)\s*:\s*[^.;]*/i,
            )

            const actualIngredients = standaloneDeclaration
              ? ingredientPart
                  .slice(0, standaloneDeclaration.index)
                  .trim()
                  .replace(/[.;,\s]+$/, '')
              : ingredientPart

            if (actualIngredients) {
              collected.ingredients.push(actualIngredients)
            }

            const embeddedDeclaration =
              standaloneDeclaration ||
              ingredientPart.match(
                /\b(?:contains|allergen|allergy advice)\b[^.;]*/i,
              )

            if (embeddedDeclaration) {
              collected.allergenDeclaration.push(
                embeddedDeclaration[0].trim(),
              )
            }
          }

          if (precautionaryMatch) {
            collected.precautionaryStatements.push(
              remainder.slice(precautionaryMatch.index).trim(),
            )
            activeSection = null
          }
        } else {
          collected[activeSection].push(remainder)
        }
      }

      break
    }

    if (matchedHeading) continue

    // Separate an inline precautionary statement from ingredients.
    const precautionaryMatch = line.match(PRECAUTIONARY)

    if (
      activeSection === 'ingredients' &&
      precautionaryMatch &&
      precautionaryMatch.index > 0
    ) {
      const ingredientPart = line
        .slice(0, precautionaryMatch.index)
        .trim()
        .replace(/[.;,\s]+$/, '')

      const precautionaryPart = line
        .slice(precautionaryMatch.index)
        .trim()

      if (ingredientPart) {
        collected.ingredients.push(ingredientPart)
      }

      collected.precautionaryStatements.push(precautionaryPart)
      activeSection = null
      continue
    }

    if (PRECAUTIONARY.test(line)) {
      collected.precautionaryStatements.push(line)
      activeSection = null
      continue
    }

    // Extract embedded allergen declarations while keeping
    // standalone declarations out of ingredient evidence.
    if (
      activeSection === 'ingredients' &&
      /\b(contains|allergen|allergy advice)\b/i.test(line)
    ) {
      const standaloneDeclaration = line.match(
        /\b(?:contains|allergen(?: information| declaration)?|allergy advice)\s*:\s*[^.;]*/i,
      )

      const embeddedDeclaration =
        standaloneDeclaration ||
        line.match(/\b(?:contains|allergen|allergy advice)\b[^.;]*/i)

      if (embeddedDeclaration) {
        collected.allergenDeclaration.push(
          embeddedDeclaration[0].trim(),
        )
      }

      const startsWithDeclaration =
        /^(contains|allergen information|allergen declaration|allergens|allergy advice)\b/i.test(line)

      if (!startsWithDeclaration) {
        const ingredientPart = standaloneDeclaration
          ? line
              .slice(0, standaloneDeclaration.index)
              .trim()
              .replace(/[.;,\s]+$/, '')
          : line

        if (ingredientPart) {
          collected.ingredients.push(ingredientPart)
        }
      }

      activeSection =
        startsWithDeclaration || standaloneDeclaration
          ? null
          : activeSection

      continue
    }

    if (ALLERGEN_DECLARATION.test(line)) {
      collected.allergenDeclaration.push(line)
      continue
    }

    if (SERVING_INFORMATION.test(line)) {
      collected.servingInformation.push(line)
      continue
    }

    // Recognise nutrient rows even when the nutrition heading
    // was missed by OCR or the label uses a tabular layout.
    if (NUTRIENT_ROW.test(line) && MEASUREMENT.test(line)) {
      collected.nutrition.push(line)
      activeSection = 'nutrition'
      continue
    }

    // Marketing claims and product descriptions are not ingredients.
    const looksLikeNonIngredientClaim =
      /^(suitable for|no artificial|free from|source of|high in|low in|rich in|gluten[- ]free|vegan|vegetarian|natural|organic|non[- ]gmo)\b/i.test(line)

    if (looksLikeNonIngredientClaim) {
      collected.unclassified.push(line)
      activeSection = null
      continue
    }

    if (activeSection && collected[activeSection]) {
      const looksLikeAdministrativeText =
        /^(imported|distributed|manufactured|packed|stored|storage|keep|directions|warning|caution|best before|use by|expiry|barcode|batch|lot number|product of|made in|contact|customer care|website|www\.)\b/i.test(line)

      if (!looksLikeAdministrativeText) {
        collected[activeSection].push(line)
        continue
      }

      activeSection = null
    }

    collected.unclassified.push(line)
  }

  // Preserve unusual measurements. Never silently correct units.
  for (const line of collected.nutrition) {
    if (/^\s*sodium\b/i.test(line) && /\d+(?:[.,]\d+)?\s*g\b/i.test(line)) {
      warnings.push(
        `Unusual sodium measurement needs manual review: "${line}"`,
      )
    }

    if (/^\s*salt\b/i.test(line) && /\d+(?:[.,]\d+)?\s*mg\b/i.test(line)) {
      warnings.push(
        `Check the salt measurement and unit: "${line}"`,
      )
    }
  }

  if (collected.unclassified.length > 0) {
    warnings.push(
      'Some label text could not be confidently assigned to a section.',
    )
  }

  if (collected.ingredients.length === 0) {
    warnings.push('An ingredients section was not confidently identified.')
  }

  if (collected.nutrition.length === 0) {
    warnings.push('A nutrition panel was not confidently identified.')
  }

  return {
    sourceText,
    sections: {
      ingredients: makeSection(collected.ingredients),
      allergenDeclaration: makeSection(collected.allergenDeclaration),
      precautionaryStatements: makeSection(collected.precautionaryStatements),
      nutrition: makeSection(collected.nutrition),
      servingInformation: makeSection(collected.servingInformation),
      unclassified: makeSection(collected.unclassified),
    },
    warnings,
    metadata: {
      hasIngredients: collected.ingredients.length > 0,
      hasAllergenDeclaration: collected.allergenDeclaration.length > 0,
      hasPrecautionaryStatements:
        collected.precautionaryStatements.length > 0,
      hasNutrition: collected.nutrition.length > 0,
      hasServingInformation: collected.servingInformation.length > 0,
      hasUnclassifiedText: collected.unclassified.length > 0,
    },
    limitation:
      'Section identification is based on extracted text and label patterns. OCR errors, complex columns and unusual layouts may require manual review. This parser does not verify food composition or product authenticity.',
  }
}
