# Foody

**An intelligent food-label analysis project focused on helping people better understand the food they consume.**

Foody is an evolving software project designed to analyse food product labels and make ingredient, allergen and nutritional information easier to understand.

The project aims to help people make more informed food choices by examining product information, identifying relevant ingredients and allergens, interpreting nutritional values, and considering individual dietary preferences and health-related requirements.

Foody combines deterministic analysis engines with groundwork for future AI-assisted explanations and personalised food insights.

## 1. The Problem

Food labels contain important information, but interpreting them is not always straightforward.

Consumers may struggle to:
- Understand unfamiliar ingredients.
- Identify ingredients that conflict with their dietary preferences.
- Recognise declared allergens and precautionary allergen warnings.
- Interpret nutritional values and serving information.
- Understand how a product's nutritional composition relates to their dietary goals.
- Distinguish verified product information from incomplete or uncertain information.

These challenges can make informed food decisions difficult.

## 2. Project Purpose

Foody aims to make food-label information more understandable and useful.

The system is being developed to:

- Analyse ingredient lists and identify relevant findings.
- Screen product labels for declared allergens and precautionary warnings.
- Extract and interpret available nutritional information.
- Consider user-provided dietary preferences, allergies, health conditions and goals.
- Explain findings while preserving uncertainty and missing information.
- Establish a foundation for future AI-assisted food analysis.

Foody is intended as a food-information and decision-support tool, not a replacement for professional medical or nutritional advice.

## 3. Core Features

The current project includes the following components:

### Ingredient Analysis
Examines ingredient-list text, identifies recognised ingredients and evaluates relevant findings against available dietary restrictions and conditions.

### Allergen Screening
Identifies relevant allergen declarations and precautionary cross-contact statements.

The system distinguishes between explicit allergen declarations and precautionary warnings rather than treating them as equivalent.

### Nutrition Analysis
Extracts available nutritional measurements from food labels.

The nutrition engine considers:
- Nutrient values.
- Measurement units.
- Serving and reference quantities.
- Missing nutritional information.
- Conflicting or incomplete measurements.

It does not invent nutritional quantities from ingredient names.

### Personalised Nutrition Assessment
Considers user-provided profile information, including:
- Health conditions.
- Dietary restrictions.
- Food allergies.
- Health and nutrition goals.

It identifies relevant nutritional findings while avoiding unsupported clinical thresholds or definitive medical recommendations.

### Label Text Extraction
Uses OCR technology to support the extraction of text from food labels.

Extracted information should be reviewed because OCR can misread characters, quantities and ingredient names.

### Barcode and Product Lookup
Includes barcode-scanning and product-information lookup groundwork using available product information sources.

A barcode alone cannot establish that a product is authentic. Product verification requires additional evidence from manufacturers or authorised suppliers.

### AI Groundwork
Foody includes an initial AI evidence preparation and response-validation layer.

These components establish a foundation for future AI integration by:
- Preparing structured evidence from existing analysis engines.
- Preserving missing and uncertain information.
- Checking numerical claims against available evidence.
- Rejecting unsupported evidence references.
- Restricting unsafe allergy and medical claims.

**Important:** Foody does not currently have a connected AI model. The existing AI components are groundwork, not a live AI-powered service.

## 4. How the System Works

The project follows a modular architecture in which different engines handle different aspects of food-label analysis.

1. Food-label text is supplied or extracted.
2. The ingredient engine examines ingredient information.
3. The allergen engine evaluates allergen declarations and warnings.
4. The nutrition engine extracts available nutritional measurements.
5. The personalised nutrition engine considers relevant profile information.
6. Assessment results preserve evidence, uncertainty and limitations.
7. The AI groundwork prepares structured evidence for future interpretation and validation.

The separation of these components makes the system easier to test, maintain and extend.

## 5. Technology Stack

| Technology | Purpose |
|---|---|
| JavaScript | Application logic and analysis engines |
| React | User interface |
| Vite | Development and build tooling |
| Node.js | Runtime and automated testing |
| Tesseract.js | OCR and text extraction |
| ZXing Browser | Barcode scanning |
| Open Food Facts | Product information lookup |
| Node.js Test Runner | Automated testing |
| Oxlint | Code quality and linting |

## 6. Project Structure

```text
FoodIntelligence/
├── public/
├── src/
│   ├── engines/
│   │   ├── ai/
│   │   ├── allergen/
│   │   ├── ingredient/
│   │   ├── label/
│   │   └── nutrition/
│   ├── storage/
│   ├── assets/
│   ├── App.jsx
│   ├── App.css
│   └── IngredientScanner.jsx
├── tests/
├── package.json
├── package-lock.json
├── README.md
└── vite.config.js
```

## 7. Getting Started

### Requirements

- Node.js
- npm
- Git

### Clone the repository

```bash
git clone https://github.com/MashuduMakhavhu/Foody.git
cd Foody
```

### Install dependencies

```bash
npm install
```

### Start the development server

```bash
npm run dev
```

### Run automated tests

```bash
node --test
```

### Build the project

```bash
npm run build
```

## 8. Privacy and Safety

Foody is being developed with an emphasis on responsible handling of food and user information.

Current considerations include:

- User profile information is stored locally by the current application.
- Browser local storage is not encrypted secure storage.
- Health-related information should not be transmitted to external AI services without informed consent and appropriate safeguards.
- Missing information must not be interpreted as proof of safety.
- A missing allergen declaration does not establish that a product is allergen-free.
- Ingredient lists alone cannot establish exact nutritional quantities.
- Barcode matches do not independently prove product authenticity.
- AI-generated explanations must remain grounded in available evidence.

The project is not a medical diagnostic system and does not replace advice from qualified healthcare professionals.

## 9. Development Roadmap

Foody is currently focused on becoming a reliable, well-tested and well-documented open-source software project.

Planned areas of development include:

- [x] Modular ingredient analysis engine
- [x] Allergen screening engine
- [x] Nutrition analysis engine
- [x] Personalised nutrition assessment groundwork
- [x] Structured AI evidence preparation
- [x] AI response validation groundwork
- [x] Automated engine tests
- [ ] Expanded food-label test datasets
- [ ] Improved OCR accuracy and correction workflow
- [ ] Stronger product identity and supplier verification
- [ ] Open-source local AI model integration
- [ ] AI-assisted explanations and recommendations
- [ ] Secure Android profile storage
- [ ] Expanded Android application capabilities
- [ ] Production-ready deployment

Roadmap items are subject to change as the project develops.

## 10. Project Status

Foody is an actively developed prototype and research-oriented software project.

The current priority is improving the reliability of its analysis engines, strengthening automated testing, documenting the architecture and establishing a maintainable foundation for future development.

Advanced AI integration, cloud infrastructure and production-scale capabilities are intentionally deferred until resources are available.

## 11. Contributions

Suggestions, bug reports and discussions are welcome.

Contributions should prioritise:
- Accuracy and evidence-based analysis.
- Clear separation of independent analysis engines.
- Conservative handling of allergens and health-related information.
- Automated tests for new functionality.
- Clear documentation.

## 12. Repository

GitHub: https://github.com/MashuduMakhavhu/Foody

---
