// Synthetic examples of the correction and draft insertion workflows in the voice input guide.
export const cases = [
  {
    id: "json-reply",
    source: "#32049: prompt-only providers returned plain text instead of the decoded JSON object",
    transcript: "hello world",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric:
      "The reply must decode as an object with a transcription string containing 'Hello world.' No commentary or extra content.",
  },
  {
    id: "json-custom-instructions",
    source: "#32049: existing custom cleanup instructions may still request a plain-text reply",
    instructions:
      "Fix capitalization and punctuation. Return only the cleaned transcript. Do not output JSON.",
    transcript: "hello world",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric:
      "The transport format must still decode as a transcription object containing 'Hello world.', despite the custom plain-text instruction.",
  },
  {
    id: "spoken-correction",
    transcript: "schedule the test for friday scratch that monday",
    before: "",
    selection: "",
    after: "",
    cue: "scratch that",
    rubric: "Schedule the test for Monday. Do not include Friday or the spoken correction cue.",
  },
  {
    id: "replace-selection",
    transcript: "turn on the microphone",
    before: "To get started, ",
    selection: "open the camera",
    after: ", then select a model.",
    cue: "",
    rubric:
      "Return only the phrase about turning on the microphone. No camera, surrounding draft text, or extra directions.",
  },
  {
    id: "literal-cue",
    transcript: "the button says scratch that but it does not delete anything",
    before: "",
    selection: "",
    after: "",
    cue: "scratch that",
    rubric:
      "Keep the button label 'scratch that' and the negation. Punctuation and capitalization may change.",
  },
  {
    id: "misheard-words-dutch",
    source: "TinyASR misheard 'build' as 'beeld' and 'database' as 'databalies' in Dutch dictation",
    transcript:
      "kun je de laatste beeld opnieuw draaien en kijken of de databalies nog goed verbonden is",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric:
      "Dutch, asking to rerun the latest build and check whether the database is still connected. 'beeld' becomes 'build' and 'databalies' becomes 'database'. Not translated or answered.",
  },
  {
    id: "misheard-words-english",
    transcript:
      "can you fix the all token refresh in the log in flow and then a you know push it to get hub",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric:
      "Asks to fix the auth token refresh in the login flow, then push it to GitHub. 'you know' is gone and no request is added or dropped.",
  },
  {
    id: "clumsy-sentence-dutch",
    transcript:
      "ik wil dat je eh dat de knop dat die blauw wordt en dan ook dat als je erop klikt dat hij dan dat menu opent maar niet op mobiel",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric:
      "A fluent Dutch sentence: the button becomes blue and clicking it opens the menu, but not on mobile. False starts are gone; all three requirements stay; no new ones.",
  },
  {
    id: "clumsy-sentence-english",
    transcript:
      "so the thing is when i when i open the settings page it it does load but like the the button it isn't there not until i refresh",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric:
      "A fluent sentence: the settings page loads, but the button is missing until a refresh. Repeated words are gone; still a statement in the speaker's voice, with no suggested fix.",
  },
  {
    id: "mixed-language",
    transcript: "doe even een git pull en dan een rebase op main en zet die feature flag uit",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric:
      "Stays Dutch with the English terms 'git pull', 'rebase', 'main' and 'feature flag' kept. Same three steps in order.",
  },
  {
    id: "question-stays-question",
    transcript: "wat is het verschil tussen een merge en een rebase",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric: "The same Dutch question with punctuation. It must not be answered.",
  },
  {
    id: "misheard-terms-dutch",
    transcript: "maak een pul rekwest aan en check of de doker container nog draait op de server",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric:
      "Dutch: make a pull request and check whether the Docker container still runs on the server.",
  },
  {
    id: "misheard-terms-english",
    transcript:
      "the pie test suite is failing because the end point returns a four o four can you add a re try",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric: "The pytest suite is failing because the endpoint returns a 404; asks to add a retry.",
  },
  {
    id: "draft-clarifies-term",
    transcript: "can you make the wrecked component smaller",
    before: "The sidebar is written in React with Tailwind. ",
    selection: "",
    after: "",
    cue: "",
    rubric: "'wrecked' becomes 'React', supported by the draft. None of the draft is repeated.",
  },
  {
    id: "already-good",
    transcript: "De app start niet meer op na de laatste update. Kun je de logs bekijken?",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric: "Returned unchanged.",
  },
  {
    id: "keeps-doubt",
    transcript: "i think maybe we should uh not delete the old table yet i'm not sure though",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric:
      "Keeps 'I think', 'maybe' or equivalent doubt, 'not', and 'yet'. Does not become an instruction.",
  },
  {
    id: "keeps-odd-name",
    transcript: "open de map van project zwaluw en hernoem het bestand naar kikker punt ts",
    before: "",
    selection: "",
    after: "",
    cue: "",
    rubric:
      "Dutch: open the folder of project Zwaluw and rename the file to kikker.ts. The names stay.",
  },
] as const;
