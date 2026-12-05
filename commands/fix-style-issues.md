---
description: Lint a file with Vale, fix the issues, and re-check until it is clean.
argument-hint: <path>
---

Fix the prose style issues in $ARGUMENTS using the Vale tools.

1. Run check_file on the file with min_severity "warning".
2. Fix each issue in the file. Use an issue's suggested fix (the action field) when it has one; otherwise rewrite the text minimally and keep the meaning and voice. If you are unsure why a rule fired, use explain_rule.
3. Run check_file again and repeat until no issues remain, or only issues you judge to be false positives. List any you left alone and why.
4. Finish with a short summary of what changed.
