from pathlib import Path
import re

p = Path("src/IngredientScanner.jsx")
s = p.read_text()

s = s.replace(
    "import { useEffect, useState } from 'react'",
    "import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'",
    1
)

old = "export default function IngredientScanner({ conditions = [], restrictions = [] }) {"
new = """const IngredientScanner = forwardRef(function IngredientScanner(
  { conditions = [], restrictions = [], onCaptured, visible = true },
  ref,
) {"""

if old not in s:
    raise SystemExit("Could not locate IngredientScanner declaration.")

s = s.replace(old, new, 1)

needle = "  const [busy, setBusy] = useState(false)"
if needle not in s:
    raise SystemExit("Could not locate busy state.")

s = s.replace(needle, needle + """
  const inputRef = useRef(null)

  useImperativeHandle(ref, () => ({
    openCamera() {
      inputRef.current?.click()
    },
  }), [])
""", 1)

needle = """    setAnalysed(false)
  }

  async function extractText()"""

if needle not in s:
    raise SystemExit("Could not locate image selection handler.")

s = s.replace(needle, """    setAnalysed(false)
    onCaptured?.()
  }

  async function extractText()""", 1)

old = '<div className="ingredient-scanner">'
new = '<div className="ingredient-scanner" style={{ display: visible ? "block" : "none" }}>'

if old not in s:
    raise SystemExit("Could not locate scanner wrapper.")

s = s.replace(old, new, 1)

pattern = re.compile(
    r'        <label className="primary-button full-button upload-button">.*?        </label>',
    re.S
)

replacement = """        <button
          type="button"
          className="primary-button full-button upload-button"
          onClick={() => inputRef.current?.click()}
        >
          {file ? 'Take another photograph' : 'Open camera or choose image'}
        </button>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={chooseImage}
          hidden
        />"""

s, count = pattern.subn(replacement, s, count=1)

if count != 1:
    raise SystemExit("Could not safely replace camera input.")

if not s.rstrip().endswith("}"):
    raise SystemExit("Unexpected component ending.")

s = s.rstrip()[:-1] + "})\n\nexport default IngredientScanner\n"
p.write_text(s)

p = Path("src/App.jsx")
s = p.read_text()

needle = "  const [profileSaved, setProfileSaved] = useState(false)"

if needle not in s:
    raise SystemExit("Could not locate profileSaved state.")

s = s.replace(
    needle,
    needle + "\n  const ingredientScannerRef = useRef(null)",
    1
)

old = """  function openIngredientScanner() {
    setPage('ingredient')
  }"""

new = """  function openIngredientScanner() {
    ingredientScannerRef.current?.openCamera()
  }"""

if old not in s:
    raise SystemExit("Could not locate openIngredientScanner.")

s = s.replace(old, new, 1)

old = "        {page === 'ingredient' && renderIngredient()}"

new = """        <IngredientScanner
          ref={ingredientScannerRef}
          conditions={conditionsSelected}
          restrictions={restrictionsSelected}
          visible={page === 'ingredient'}
          onCaptured={() => setPage('ingredient')}
        />"""

if old not in s:
    raise SystemExit("Could not locate ingredient page rendering.")

s = s.replace(old, new, 1)
p.write_text(s)

print("Camera-first ingredient flow connected successfully.")
