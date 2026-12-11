from pathlib import Path

path = Path("src/App.jsx")
s = path.read_text()

def replace_once(old, new, label):
    global s
    count = s.count(old)
    if count != 1:
        raise SystemExit(
            f"STOP: {label}: expected 1 match, found {count}. "
            "App.jsx was not modified."
        )
    s = s.replace(old, new, 1)

replace_once(
    "import IngredientScanner from './IngredientScanner.jsx'",
    "import IngredientScanner from './IngredientScanner.jsx'\n"
    "import { loadProfile, saveProfile } from './storage/profileStorage.js'",
    "profile storage import",
)

replace_once(
    """  const [conditionsSelected, setConditionsSelected] = useState([])
  const [restrictionsSelected, setRestrictionsSelected] = useState([])
  const [goalsSelected, setGoalsSelected] = useState([])""",
    """  const [conditionsSelected, setConditionsSelected] = useState(
    () => loadProfile().conditions,
  )
  const [restrictionsSelected, setRestrictionsSelected] = useState(
    () => loadProfile().restrictions,
  )
  const [goalsSelected, setGoalsSelected] = useState(
    () => loadProfile().goals,
  )""",
    "persistent profile state",
)

replace_once(
    "  const [profileSaved, setProfileSaved] = useState(false)",
    "  const [profileSaved, setProfileSaved] = useState(false)\n"
    "  const [profileSaveError, setProfileSaveError] = useState('')",
    "profile save feedback state",
)

replace_once(
    """          onClick={() => {
            setProfileSaved(true)
            setPage('home')
          }}""",
    """          onClick={() => {
            const saved = saveProfile({
              conditions: conditionsSelected,
              restrictions: restrictionsSelected,
              goals: goalsSelected,
            })

            if (saved) {
              setProfileSaveError('')
              setProfileSaved(true)
              setPage('home')
            } else {
              setProfileSaveError(
                'Your profile could not be saved on this device. Check available storage and try again.',
              )
            }
          }}""",
    "save profile action",
)

replace_once(
    """        {profileSaved && <p className="success-message">Profile saved.</p>}""",
    """        {profileSaved && <p className="success-message">Profile saved on this device.</p>}
        {profileSaveError && <p className="error-message">{profileSaveError}</p>}""",
    "profile save feedback",
)

path.write_text(s)
print("Local profile storage connected successfully.")
