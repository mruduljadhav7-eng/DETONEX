---
name: Aluminum detection substring bug
description: The compute_cj aluminum enhancement check used "al " substring which falsely matched compound names containing "special" (e.g. "special wax"). Fixed with word-boundary logic.
---

# Aluminum detection substring bug

## The rule
In `compute_cj` (detonation.py), the aluminum enhancement check must use word-boundary matching, not raw substring.

The correct check:
```python
_is_al = (
    "aluminum" in cname
    or "aluminium" in cname
    or cname == "al"
    or cname.startswith("al ")
    or cname.endswith(" al")
    or " al " in cname
)
```

## Why
The original code used `"al " in cname` which matched "speci**al** wax" (the word "special" ends with "al" followed by a space). This caused a spurious +15% aluminum D-boost to be applied to any formulation containing a component whose name includes the word "special".

Caught by `test_multi_temp_formulations.py::TestAliasResolution::test_special_wax_name_variants` when SWAX8 aliases were added.

## How to apply
Any future modification to the Al detection in `compute_cj` must preserve this word-boundary logic. The pattern `any(al in cname for al in (" al", "al "))` must NOT be used.
