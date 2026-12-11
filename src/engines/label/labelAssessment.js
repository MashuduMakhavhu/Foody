import { parseFoodLabel } from './labelEngine.js'
import { assessIngredients } from '../ingredient/ingredientEngine.js'
import { assessAllergens } from '../allergen/allergenEngine.js'
import { parseNutritionLabel } from '../nutrition/nutritionEngine.js'
import { assessNutrition } from '../nutrition/nutritionAssessment.js'

export function assessFoodLabel(
  input,
  restrictions = [],
  conditions = [],
  allergies = [],
) {
  const parsedLabel = parseFoodLabel(input)

  const ingredientEvidence = parsedLabel.sections.ingredients.text

  const allergenEvidence = [
    ingredientEvidence,
    parsedLabel.sections.allergenDeclaration.text,
    parsedLabel.sections.precautionaryStatements.text,
  ]
    .filter(Boolean)
    .join('\n')

  const nutritionEvidence = [
    parsedLabel.sections.nutrition.text,
    parsedLabel.sections.servingInformation.text,
  ]
    .filter(Boolean)
    .join('\n')

  const assessment = assessIngredients(
    ingredientEvidence,
    restrictions,
    conditions,
  )

  const allergenAssessment = assessAllergens(
    allergenEvidence,
    allergies,
  )

  const parsedNutrition = parseNutritionLabel(nutritionEvidence)
  const nutritionAssessment = parsedNutrition
  const nutritionInterpretation = assessNutrition(parsedNutrition)

  return {
    parsedLabel,
    ingredientEvidence,
    allergenEvidence,
    nutritionEvidence,
    parsedNutrition,
    assessment,
    allergenAssessment,
    nutritionAssessment,
    nutritionInterpretation,
  }
}
