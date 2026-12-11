function safeArray(value) {
  return Array.isArray(value) ? value : []
}

function safeText(value) {
  return typeof value === 'string' ? value : ''
}

function cleanMeasurements(measurements) {
  return safeArray(measurements).map((item) => ({
    value: Number.isFinite(item?.value) ? item.value : null,
    unit: safeText(item?.unit),
    basis: safeText(item?.basis) || 'unspecified',
  }))
}

export function prepareAIEvidence({
  sourceText = '',
  ingredientAssessment = {},
  allergenAssessment = {},
  nutritionAssessment = {},
  personalisedNutrition = {},
  profile = {},
} = {}) {
  const conditions = safeArray(profile.conditions)
  const restrictions = safeArray(profile.restrictions)
  const goals = safeArray(profile.goals)
  const allergies = safeArray(profile.allergies)

  return {
    schemaVersion: '1.0',

    source: {
      type: 'user_provided_food_label_text',
      text: safeText(sourceText),
      verification: 'not_independently_verified',
    },

    profileContext: {
      conditions,
      restrictions,
      goals,
      allergies,
    },

    ingredientScreening: {
      status: safeText(ingredientAssessment.status) || 'not_assessed',
      findings: safeArray(ingredientAssessment.findings),
      limitations: safeArray(ingredientAssessment.limitations),
    },

    allergenScreening: {
      status: safeText(allergenAssessment.status) || 'not_assessed',
      findings: safeArray(allergenAssessment.findings),
      limitation: safeText(allergenAssessment.limitation),
    },

    nutritionScreening: {
      panelDetected: Boolean(nutritionAssessment.panelDetected),
      valuesExtracted: Boolean(nutritionAssessment.valuesExtracted),
      nutrients: Object.fromEntries(
        Object.entries(nutritionAssessment.nutrients || {}).map(
          ([key, nutrient]) => [
            key,
            {
              status: safeText(nutrient?.status) || 'not_assessed',
              measurements: cleanMeasurements(nutrient?.measurements),
              conflicts: safeArray(nutrient?.conflicts),
              rawLines: safeArray(nutrient?.rawLines),
            },
          ],
        ),
      ),
      incompleteRows: safeArray(nutritionAssessment.incompleteRows),
    },

    personalisedNutrition: {
      profileConsidered: Boolean(personalisedNutrition.profileConsidered),
      findings: safeArray(personalisedNutrition.findings),
      specialGuidance: safeArray(personalisedNutrition.specialGuidance),
      limitation: safeText(personalisedNutrition.limitation),
    },

    aiInstructions: {
      role: 'explanation_only',
      mayInventEvidence: false,
      mayInventNutrientValues: false,
      mayDeclareFoodAllergySafety: false,
      mayDiagnoseMedicalConditions: false,
      mustRespectEvidenceUncertainty: true,
      mustIdentifyMissingInformation: true,
    },
  }
}
