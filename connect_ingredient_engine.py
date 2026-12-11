from pathlib import Path

path = Path('src/IngredientScanner.jsx')
s = path.read_text()

old_import = "import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'"
new_import = old_import + "\nimport { assessIngredients } from './engines/ingredient/ingredientEngine.js'"

if s.count(old_import) != 1:
    raise SystemExit('STOP: React import did not match exactly once. No changes made.')

start = s.find('  const lower = text.toLowerCase()')
end = s.find('  return (', start)

if start < 0 or end < 0:
    raise SystemExit('STOP: Assessment block boundaries not found. No changes made.')

s = s.replace(old_import, new_import, 1)

replacement = """  const { findings, hasDiabetes, hasKidneyDisease } = assessIngredients(
    analysed ? text : '',
    restrictions,
    conditions,
  )

"""

s = s[:start] + replacement + s[end:]

path.write_text(s)
print('Ingredient engine connected successfully.')
