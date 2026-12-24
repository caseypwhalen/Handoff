# Spotcheck data

Copied from [caseypwhalen/spotcheck](https://github.com/caseypwhalen/spotcheck) at commit
`847aab473a9553bb85e66d9a32c892972dffba6f`. Handoff adds no new data. Do not edit these files.

- `data/items.jsonl` holds the 98 dev rows only, each line unchanged. The holdout rows were
  filtered out while copying, and `src/holdout.test.ts` fails if any appear in this repo.
- Every other file is an exact copy.
- Judge A is Haiku (`claude-haiku-5-5`). Judge B is Opus (`claude-opus-5-5`).
